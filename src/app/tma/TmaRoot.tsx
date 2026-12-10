"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { IntlProvider, useTranslations } from "use-intl";
import type { TmaMe } from "@/lib/tma/present";
import { IconBookmark, IconCompass, IconOlympiad, IconUser } from "@/components/icons";
import { applyTheme, haptic, tg } from "./telegram";

type Messages = Record<string, unknown>;
type Phase = "init" | "outside" | "ready" | "authError" | "expired";

export class ApiError extends Error {
  constructor(public status: number, public code: string) {
    super(code);
  }
}

interface Ctx {
  me: TmaMe;
  api: <T>(path: string, init?: { method?: string; body?: unknown }) => Promise<T>;
  setLanguage: (language: string) => Promise<void>;
  /** A screen can take over the Back button (e.g. to close a form); null gives it back. */
  setBackHandler: (h: (() => void) | null) => void;
  /** After a profile save: the new "me" (grade, hasProfile) for the other screens. */
  setMe: (me: TmaMe) => void;
}

const TmaContext = createContext<Ctx | null>(null);

export function useTma(): Ctx {
  const c = useContext(TmaContext);
  if (!c) throw new Error("useTma outside TmaRoot");
  return c;
}

const TABS = [
  { href: "/tma", key: "tabCatalog", icon: IconCompass },
  { href: "/tma/saved", key: "tabSaved", icon: IconBookmark },
  { href: "/tma/portfolio", key: "tabPortfolio", icon: IconOlympiad },
  { href: "/tma/profile", key: "tabProfile", icon: IconUser },
] as const;

export function TmaRoot({ children, bot }: { children: ReactNode; bot: string | null }) {
  const [phase, setPhase] = useState<Phase>("init");
  const [me, setMe] = useState<TmaMe | null>(null);
  const [messages, setMessages] = useState<Messages | null>(null);
  const token = useRef<string | null>(null);

  const signIn = useCallback(async () => {
    const w = tg();
    if (!w?.initData) return setPhase("outside");
    try {
      const res = await fetch("/api/tma/session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ initData: w.initData }),
      });
      if (!res.ok) return setPhase(res.status === 401 ? "expired" : "authError");
      const data = (await res.json()) as { token: string; me: TmaMe; messages: Messages };
      token.current = data.token;
      setMe(data.me);
      setMessages(data.messages);
      document.documentElement.lang = data.me.language;
      setPhase("ready");
    } catch {
      setPhase("authError");
    }
  }, []);

  useEffect(() => {
    const w = tg();
    if (w) {
      w.ready();
      w.expand();
      if (w.isVersionAtLeast("7.7")) w.disableVerticalSwipes?.();
      applyTheme(w);
      const onTheme = () => applyTheme(w);
      w.onEvent("themeChanged", onTheme);
      void signIn();
      return () => w.offEvent("themeChanged", onTheme);
    }
    // telegram-web-app.js failed to load (network): treat as outside Telegram.
    setPhase("outside");
  }, [signIn]);

  const api = useCallback(async <T,>(path: string, init?: { method?: string; body?: unknown }): Promise<T> => {
    const res = await fetch(path, {
      method: init?.method ?? "GET",
      headers: { Authorization: `Bearer ${token.current ?? ""}`, ...(init?.body !== undefined ? { "Content-Type": "application/json" } : {}) },
      body: init?.body !== undefined ? JSON.stringify(init.body) : undefined,
      cache: "no-store",
    });
    const data = (await res.json().catch(() => ({}))) as { error?: string };
    if (res.status === 401) setPhase("expired");
    if (!res.ok) throw new ApiError(res.status, data.error ?? "generic");
    return data as T;
  }, []);

  const setLanguage = useCallback(
    async (language: string) => {
      const data = await api<{ me: TmaMe; messages: Messages }>("/api/tma/me", { method: "PATCH", body: { language } });
      setMe(data.me);
      setMessages(data.messages);
      document.documentElement.lang = data.me.language;
    },
    [api],
  );

  const [backHandler, setBackHandlerState] = useState<(() => void) | null>(null);
  const setBackHandler = useCallback((h: (() => void) | null) => setBackHandlerState(() => h), []);

  const ctx = useMemo<Ctx | null>(() => (me ? { me, api, setLanguage, setBackHandler, setMe } : null), [me, api, setLanguage, setBackHandler]);

  if (phase === "outside") return <Outside bot={bot} />;
  if (phase === "init" || (phase === "ready" && (!ctx || !messages))) return <Splash />;
  if (phase !== "ready" || !ctx || !messages) return <Problem phase={phase} onRetry={() => { setPhase("init"); void signIn(); }} />;

  return (
    <IntlProvider locale={ctx.me.language} messages={messages} timeZone="Asia/Tashkent">
      <TmaContext.Provider value={ctx}>
        <BackButtonSync handler={backHandler} />
        <main className="mx-auto min-h-screen max-w-xl px-4 pt-4 pb-28">{children}</main>
        <TabBar />
      </TmaContext.Provider>
    </IntlProvider>
  );
}

/** Telegram's native Back button: shown off the tab roots, or when a screen has taken it over. */
function BackButtonSync({ handler }: { handler: (() => void) | null }) {
  const pathname = usePathname();
  const router = useRouter();
  const depth = useRef(0);
  const last = useRef(pathname);

  useEffect(() => {
    if (last.current !== pathname) depth.current += 1;
    last.current = pathname;
  }, [pathname]);

  useEffect(() => {
    const w = tg();
    if (!w?.isVersionAtLeast("6.1")) return;
    const isRoot = TABS.some((t) => t.href === pathname);
    if (isRoot && !handler) {
      w.BackButton.hide();
      return;
    }
    const onBack = () => {
      haptic.select();
      if (handler) handler();
      else if (depth.current > 0) router.back();
      else router.replace("/tma");
    };
    w.BackButton.onClick(onBack);
    w.BackButton.show();
    return () => w.BackButton.offClick(onBack);
  }, [pathname, handler, router]);
  return null;
}

/**
 * Telegram's MainButton for the current screen. Pass null to hide it.
 * The click handler is read from a ref so a new closure does not re-register the button.
 */
export function useMainButton(opts: { text: string; onClick: () => void; progress?: boolean; active?: boolean } | null): void {
  const cb = useRef<() => void>(() => undefined);
  cb.current = opts?.onClick ?? (() => undefined);
  const text = opts?.text ?? null;
  const progress = !!opts?.progress;
  const active = opts?.active ?? true;

  useEffect(() => {
    const w = tg();
    if (!w?.initData) return;
    const b = w.MainButton;
    if (text === null) {
      b.hide();
      return;
    }
    const handler = () => cb.current();
    b.setParams({
      text,
      is_visible: true,
      is_active: active,
      color: w.themeParams.button_color,
      text_color: w.themeParams.button_text_color,
    });
    if (progress) b.showProgress(false);
    else b.hideProgress();
    b.onClick(handler);
    return () => b.offClick(handler);
  }, [text, progress, active]);

  useEffect(() => () => tg()?.MainButton.hide(), []);
}

function TabBar() {
  const t = useTranslations("tma");
  const pathname = usePathname();
  return (
    <nav
      className="pointer-events-none fixed inset-x-0 z-20 flex justify-center px-4"
      style={{ bottom: "calc(var(--tg-safe-area-inset-bottom, env(safe-area-inset-bottom)) + 10px)" }}
    >
      <div className="pointer-events-auto flex gap-1 rounded-full border border-tg-separator/70 bg-tg-bg/90 p-1.5 shadow-[0_12px_32px_-12px_rgb(0_0_0/0.35)] backdrop-blur-xl">
        {TABS.map((tab) => {
          const active = tab.href === "/tma" ? pathname === "/tma" || pathname.startsWith("/tma/o/") : pathname.startsWith(tab.href);
          return (
            <Link
              key={tab.href}
              href={tab.href}
              onClick={() => haptic.select()}
              className={`flex items-center gap-1.5 rounded-full px-4 py-2.5 text-[13px] font-semibold transition-colors ${active ? "bg-tg-button text-tg-button-text" : "text-tg-hint"}`}
              aria-current={active ? "page" : undefined}
            >
              <tab.icon className="size-5" strokeWidth={active ? 2 : 1.75} />
              <span className={active ? "" : "sr-only"}>{t(tab.key)}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}

function Splash() {
  return (
    <div className="flex min-h-screen items-center justify-center">
      <span className="size-8 animate-spin rounded-full border-[3px] border-tg-hint/30 border-t-tg-button" aria-label="Loading" />
    </div>
  );
}

/** Opened in a normal browser: no initData, nothing to sign in with. Shown before messages are loaded, so in all three languages. */
function Outside({ bot }: { bot: string | null }) {
  const lines = [
    ["Ilovani Telegramda oching", "GoChance botini oching va «Ilova» tugmasini bosing."],
    ["Откройте приложение в Telegram", "Откройте бота GoChance и нажмите кнопку «Приложение»."],
    ["Open the app in Telegram", "Open the GoChance bot and tap the App button."],
  ];
  return (
    <div className="mx-auto flex min-h-screen max-w-md flex-col justify-center gap-5 p-6 text-center">
      <IconCompass className="mx-auto size-14 text-tg-button" />
      {lines.map(([h, p]) => (
        <div key={h}>
          <p className="font-semibold">{h}</p>
          <p className="hint mt-1">{p}</p>
        </div>
      ))}
      {bot && (
        <a href={`https://t.me/${bot}`} className="tg-btn mx-auto bg-tg-button text-tg-button-text">
          @{bot}
        </a>
      )}
    </div>
  );
}

function Problem({ phase, onRetry }: { phase: Phase; onRetry: () => void }) {
  const text =
    phase === "expired"
      ? ["Sessiya tugadi — ilovani qayta oching.", "Сессия истекла — откройте приложение заново.", "Your session has expired. Please reopen the app."]
      : ["Kirib boʻlmadi.", "Не удалось войти.", "Could not sign you in."];
  return (
    <div className="mx-auto flex min-h-screen max-w-md flex-col justify-center gap-3 p-6 text-center">
      <div className="text-5xl" aria-hidden>⚠️</div>
      {text.map((l) => <p key={l} className="hint">{l}</p>)}
      <div className="mt-2 flex justify-center gap-2">
        {phase === "expired" ? (
          <button className="tg-btn bg-tg-button text-tg-button-text" onClick={() => tg()?.close()}>OK</button>
        ) : (
          <button className="tg-btn bg-tg-button text-tg-button-text" onClick={onRetry}>↻</button>
        )}
      </div>
    </div>
  );
}
