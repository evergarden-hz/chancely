import { EnvHttpProxyAgent, fetch, type Dispatcher } from "undici";

export interface UrlCheck {
  url: string;
  ok: boolean;
  status: number | null;
  final_url: string | null;
  error: string | null;
}

// Honour HTTPS_PROXY / HTTP_PROXY / NO_PROXY when they are set (CI, corporate networks).
const dispatcher: Dispatcher | undefined =
  process.env.HTTPS_PROXY || process.env.https_proxy || process.env.HTTP_PROXY || process.env.http_proxy
    ? new EnvHttpProxyAgent()
    : undefined;

const HEADERS = {
  // Some sites refuse requests without a browser-like user agent.
  "user-agent": "Mozilla/5.0 (compatible; OpportunityLinkChecker/1.0; +https://github.com/evergarden-hz/chancely)",
  accept: "text/html,application/xhtml+xml,application/pdf;q=0.9,*/*;q=0.8",
};

/** Opens one URL. HEAD first (cheap); falls back to GET when HEAD is refused. */
export async function checkUrl(url: string, timeoutMs = 20_000): Promise<UrlCheck> {
  const attempt = async (method: "HEAD" | "GET") => {
    const res = await fetch(url, {
      method,
      redirect: "follow",
      headers: HEADERS,
      signal: AbortSignal.timeout(timeoutMs),
      dispatcher,
    });
    // Release the socket without downloading the body.
    await res.body?.cancel().catch(() => {});
    return res;
  };

  try {
    let res = await attempt("HEAD");
    if (res.status >= 400) res = await attempt("GET");
    return { url, ok: res.status < 400, status: res.status, final_url: res.url || url, error: null };
  } catch (e) {
    const err = e as Error & { cause?: { code?: string; message?: string } };
    return {
      url,
      ok: false,
      status: null,
      final_url: null,
      error: err.cause?.code ?? err.cause?.message ?? err.name ?? "error",
    };
  }
}

/** Checks many URLs with limited concurrency (and at most 2 at a time per host). */
export async function checkUrls(urls: string[], concurrency = 8): Promise<UrlCheck[]> {
  const results: UrlCheck[] = new Array(urls.length);
  const perHost = new Map<string, number>();
  let next = 0;

  const worker = async () => {
    while (next < urls.length) {
      const i = next++;
      const url = urls[i]!;
      const host = new URL(url).host;
      while ((perHost.get(host) ?? 0) >= 2) await new Promise((r) => setTimeout(r, 100));
      perHost.set(host, (perHost.get(host) ?? 0) + 1);
      try {
        results[i] = await checkUrl(url);
      } finally {
        perHost.set(host, (perHost.get(host) ?? 1) - 1);
      }
    }
  };
  await Promise.all(Array.from({ length: Math.min(concurrency, urls.length) }, worker));
  return results;
}
