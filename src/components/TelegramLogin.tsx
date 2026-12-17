"use client";

import { useEffect, useRef, useState } from "react";

/**
 * Telegram Login Widget in redirect mode: after confirming in Telegram the browser goes to
 * /api/auth/telegram/<locale>?id=…&hash=…, where the signature is checked on the server.
 *
 * The widget is an iframe from oauth.telegram.org, which some browsers, extensions and networks block.
 * So there is also a plain link to Telegram's full-page login. It comes back to this page with the
 * signed data in `#tgAuthResult=<base64 JSON>`, which is forwarded to the same server route.
 */
export function TelegramLogin({
  bot,
  botId,
  locale,
  next,
  labels,
  compact = false,
}: {
  bot: string;
  botId: string | null;
  locale: string;
  next: string;
  labels: { button: string; fallback: string };
  /** Secondary placement (under the email form): the fallback link is a plain outlined button. */
  compact?: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [authHref, setAuthHref] = useState<string | null>(null);

  useEffect(() => {
    const authUrl = `${window.location.origin}/api/auth/telegram/${locale}`;

    // Back from the full-page login: hand the signed fields to the server.
    const m = window.location.hash.match(/^#tgAuthResult=([A-Za-z0-9_\-+/=]+)/);
    if (m?.[1]) {
      try {
        const b64 = m[1].replace(/-/g, "+").replace(/_/g, "/");
        const json = decodeURIComponent(
          Array.from(atob(b64 + "===".slice((b64.length + 3) % 4)), (c) => "%" + c.charCodeAt(0).toString(16).padStart(2, "0")).join(""),
        );
        const data = JSON.parse(json) as Record<string, string | number>;
        const qs = new URLSearchParams(Object.entries(data).map(([k, v]) => [k, String(v)]));
        window.location.replace(`${authUrl}?${qs}`);
        return;
      } catch {
        history.replaceState(null, "", window.location.pathname + window.location.search);
      }
    }

    // Where to go after login: a short-lived, non-sensitive cookie (validated on the server).
    document.cookie = `gc_next=${encodeURIComponent(next)}; path=/api/auth; max-age=900; samesite=lax`;

    if (botId) {
      const origin = window.location.origin;
      const qs = new URLSearchParams({
        bot_id: botId,
        origin,
        return_to: `${origin}/${locale}/login`,
        request_access: "write",
        lang: locale,
      });
      setAuthHref(`https://oauth.telegram.org/auth?${qs}`);
      // Compact: one plain button to Telegram's full-page login, no widget iframe.
      if (compact) return;
    }

    const el = ref.current;
    if (!el) return;
    const s = document.createElement("script");
    s.src = "https://telegram.org/js/telegram-widget.js?22";
    s.async = true;
    s.setAttribute("data-telegram-login", bot);
    s.setAttribute("data-size", "large");
    s.setAttribute("data-radius", "12");
    s.setAttribute("data-lang", locale);
    s.setAttribute("data-request-access", "write");
    s.setAttribute("data-auth-url", authUrl);
    el.replaceChildren(s);
    return () => el.replaceChildren();
  }, [bot, botId, locale, next, compact]);

  return (
    <div className="space-y-4">
      {compact && botId ? (
        <a
          href={authHref ?? "#"}
          aria-disabled={!authHref}
          className="inline-flex w-full items-center justify-center gap-3 rounded-none bg-white px-5 py-3 text-[15px] font-bold text-ink shadow-[inset_0_0_0_1px_var(--color-edge)] transition-colors hover:bg-stone-50"
        >
          <svg aria-hidden viewBox="0 0 24 24" className="size-5">
            <circle cx="12" cy="12" r="12" fill="#2AABEE" />
            <path fill="#fff" d="M5.4 11.8 16.9 7.4c.5-.2 1 .1.8.9l-2 9.3c-.1.6-.5.8-1 .5l-3-2.2-1.4 1.4c-.2.2-.3.3-.6.3l.2-3.1 5.6-5c.2-.2 0-.3-.4-.1l-6.9 4.3-3-.9c-.6-.2-.7-.6.2-1z" />
          </svg>
          {labels.button}
        </a>
      ) : (
        <div ref={ref} className="flex min-h-12 justify-center" />
      )}
      {authHref && !compact && (
        <div className="space-y-2">
          <p className="text-[13px] text-muted">{labels.fallback}</p>
          <a href={authHref} className="btn-primary inline-flex rounded-none px-5 py-3 text-[15px] font-bold">
            {labels.button}
          </a>
        </div>
      )}
    </div>
  );
}
