"use client";

/** The part of Telegram's WebApp object (telegram-web-app.js) that the Mini App uses. */
interface TgButton {
  setParams(p: { text?: string; color?: string; text_color?: string; is_active?: boolean; is_visible?: boolean }): void;
  show(): void;
  hide(): void;
  onClick(cb: () => void): void;
  offClick(cb: () => void): void;
  showProgress(leaveActive?: boolean): void;
  hideProgress(): void;
}

export interface TgWebApp {
  initData: string;
  version: string;
  platform: string;
  colorScheme: "light" | "dark";
  themeParams: Record<string, string | undefined>;
  isVersionAtLeast(v: string): boolean;
  ready(): void;
  expand(): void;
  close(): void;
  disableVerticalSwipes?(): void;
  setHeaderColor(c: string): void;
  setBackgroundColor(c: string): void;
  setBottomBarColor?(c: string): void;
  onEvent(e: string, cb: () => void): void;
  offEvent(e: string, cb: () => void): void;
  openLink(url: string): void;
  openTelegramLink(url: string): void;
  showConfirm(message: string, cb: (ok: boolean) => void): void;
  showAlert(message: string, cb?: () => void): void;
  MainButton: TgButton;
  BackButton: { show(): void; hide(): void; onClick(cb: () => void): void; offClick(cb: () => void): void };
  HapticFeedback: {
    impactOccurred(style: "light" | "medium" | "heavy" | "rigid" | "soft"): void;
    notificationOccurred(type: "error" | "success" | "warning"): void;
    selectionChanged(): void;
  };
}

declare global {
  interface Window {
    Telegram?: { WebApp?: TgWebApp };
  }
}

export function tg(): TgWebApp | null {
  return typeof window === "undefined" ? null : (window.Telegram?.WebApp ?? null);
}

const at = (v: string) => !!tg()?.isVersionAtLeast(v);

export const haptic = {
  select: () => at("6.1") && tg()!.HapticFeedback.selectionChanged(),
  success: () => at("6.1") && tg()!.HapticFeedback.notificationOccurred("success"),
  error: () => at("6.1") && tg()!.HapticFeedback.notificationOccurred("error"),
};

/** External links open in the system browser (Telegram's in-app browser on mobile). */
export function openLink(url: string): void {
  const w = tg();
  if (w?.initData) w.openLink(url);
  else window.open(url, "_blank", "noopener,noreferrer");
}

/** t.me links open inside Telegram (e.g. the bot's /pro screen). */
export function openTelegramLink(url: string): void {
  const w = tg();
  if (w?.initData) w.openTelegramLink(url);
  else window.open(url, "_blank", "noopener,noreferrer");
}

export function confirmDialog(message: string): Promise<boolean> {
  return new Promise((resolve) => {
    try {
      if (at("6.2")) tg()!.showConfirm(message, resolve);
      else resolve(window.confirm(message));
    } catch {
      // Telegram refuses a second popup while one is open.
      resolve(false);
    }
  });
}

export function alertDialog(message: string): void {
  try {
    if (at("6.2")) tg()!.showAlert(message);
    else window.alert(message);
  } catch {
    /* a popup is already open */
  }
}

/** Header, background and bottom-bar colours follow the theme; dark: variants follow the colour scheme. */
export function applyTheme(w: TgWebApp): void {
  document.documentElement.dataset.scheme = w.colorScheme;
  if (w.isVersionAtLeast("6.1")) {
    w.setHeaderColor("secondary_bg_color");
    w.setBackgroundColor("secondary_bg_color");
  }
  if (w.isVersionAtLeast("7.10")) w.setBottomBarColor?.("secondary_bg_color");
}

export const supports = { backButton: () => at("6.1") };
