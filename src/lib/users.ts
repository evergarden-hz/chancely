import "server-only";
import type { TelegramIdentity } from "./auth/telegram";
import { db } from "./db/client";
import type { AppUser } from "./types";

function adminIds(): Set<number> {
  return new Set(
    (process.env.ADMIN_TELEGRAM_IDS ?? "")
      .split(",")
      .map((s) => Number(s.trim()))
      .filter((n) => Number.isSafeInteger(n) && n > 0),
  );
}

/** Find or create the user for a verified Telegram identity. */
export async function upsertTelegramUser(t: TelegramIdentity, language: string): Promise<AppUser> {
  const username = t.username && /^[A-Za-z0-9_]{3,64}$/.test(t.username) ? t.username : null;
  const row: Record<string, unknown> = {
    telegram_id: t.id,
    telegram_username: username,
    first_name: t.first_name ? t.first_name.slice(0, 128) : null,
    last_seen_at: new Date().toISOString(),
  };
  if (adminIds().has(t.id)) row.role = "admin";
  const { data: existing } = await db().from("users").select("id").eq("telegram_id", t.id).maybeSingle();
  if (!existing) row.language = ["uz", "ru", "en"].includes(language) ? language : "uz";
  const { data, error } = await db().from("users").upsert(row, { onConflict: "telegram_id" }).select("*").single();
  if (error) throw new Error(error.message);
  return data as AppUser;
}

export async function userByTelegramId(telegramId: number): Promise<AppUser | null> {
  const { data } = await db().from("users").select("*").eq("telegram_id", telegramId).maybeSingle();
  return (data as AppUser | null) ?? null;
}

/** Telegram's language_code ("ru", "uz", "en-US") -> one of our locales. */
export function localeFromTelegram(code: string | undefined): "uz" | "ru" | "en" {
  const c = (code ?? "").slice(0, 2).toLowerCase();
  return c === "ru" ? "ru" : c === "en" ? "en" : "uz";
}
