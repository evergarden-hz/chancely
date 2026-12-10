"use client";

import { useEffect, useRef } from "react";

/**
 * Telegram Login Widget in redirect mode: after confirming in Telegram the browser goes to
 * /api/auth/telegram/<locale>?id=…&hash=…, where the signature is checked on the server.
 */
export function TelegramLogin({ bot, locale, next }: { bot: string; locale: string; next: string }) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    // Where to go after login: a short-lived, non-sensitive cookie (validated on the server).
    document.cookie = `gc_next=${encodeURIComponent(next)}; path=/api/auth; max-age=900; samesite=lax`;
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
    s.setAttribute("data-auth-url", `${window.location.origin}/api/auth/telegram/${locale}`);
    el.replaceChildren(s);
    return () => el.replaceChildren();
  }, [bot, locale, next]);

  return <div ref={ref} className="flex min-h-12 justify-center" />;
}
