import { LOCALES } from "./constants";

export function siteUrl(): string {
  // NEXT_PUBLIC_SITE_URL wins; then the host's own variable (Vercel: VERCEL_URL, Netlify: URL).
  const u = process.env.NEXT_PUBLIC_SITE_URL || (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : process.env.URL || "http://localhost:3000");
  return u.replace(/\/$/, "");
}

/** hreflang alternates for a path without the locale prefix ("/catalog"). */
export function alternates(locale: string, path: string) {
  const p = path === "/" ? "" : path;
  return {
    canonical: `/${locale}${p}`,
    languages: { ...Object.fromEntries(LOCALES.map((l) => [l, `/${l}${p}`])), "x-default": `/uz${p}` },
  };
}

export function botUsername(): string | null {
  const u = process.env.TELEGRAM_BOT_USERNAME?.replace(/^@/, "");
  return u && /^[A-Za-z0-9_]{5,32}$/.test(u) ? u : null;
}

export function telegramBotLink(start?: string): string | null {
  const u = botUsername();
  if (!u) return null;
  return start ? `https://t.me/${u}?start=${encodeURIComponent(start)}` : `https://t.me/${u}`;
}

/** A same-site path to return to after login; anything else falls back to "/". */
export function safeReturnPath(p: string | null | undefined): string {
  if (!p || !p.startsWith("/") || p.startsWith("//") || p.includes("\\") || p.length > 300) return "/";
  return p;
}

/** Numeric bot id: the part of the bot token before the colon. Public (it is in every t.me link to the bot). */
export function botId(): string | null {
  const id = process.env.TELEGRAM_BOT_TOKEN?.split(":")[0];
  return id && /^\d+$/.test(id) ? id : null;
}
