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

export type AuthLinkResult =
  | { ok: true; user: AppUser; created: boolean }
  | { ok: false; error: "linked_elsewhere" | "already_linked" | "db" };

/**
 * Our user for a verified Supabase Auth account (Google or email + password).
 *  - Account already known: that user. If someone else is signed in, refuse (no silent account switch).
 *  - Unknown, and a Telegram user is signed in without a Google/email login yet: link it to them.
 *  - Unknown, nobody signed in: a new user without Telegram.
 */
export async function userForAuthAccount(
  auth: { id: string; email: string | null; name: string | null },
  language: string,
  current: AppUser | null,
): Promise<AuthLinkResult> {
  const { data: existing } = await db().from("users").select("*").eq("auth_user_id", auth.id).maybeSingle();
  if (existing) {
    const user = existing as AppUser;
    if (current && current.id !== user.id) return { ok: false, error: "linked_elsewhere" };
    await db().from("users").update({ last_seen_at: new Date().toISOString() }).eq("id", user.id);
    return { ok: true, user, created: false };
  }

  if (current) {
    if (current.auth_user_id) return { ok: false, error: "already_linked" };
    const patch: Record<string, unknown> = { auth_user_id: auth.id };
    if (!current.email && auth.email) patch.email = auth.email;
    if (!current.first_name && auth.name) patch.first_name = auth.name;
    const { data, error } = await db().from("users").update(patch).eq("id", current.id).is("auth_user_id", null).select("*").maybeSingle();
    if (error || !data) return { ok: false, error: "db" };
    return { ok: true, user: data as AppUser, created: false };
  }

  const { data, error } = await db()
    .from("users")
    .insert({
      auth_user_id: auth.id,
      email: auth.email,
      first_name: auth.name,
      language: ["uz", "ru", "en"].includes(language) ? language : "uz",
      last_seen_at: new Date().toISOString(),
    })
    .select("*")
    .single();
  if (error || !data) {
    // Two tabs finishing at once: the other one created it.
    const { data: again } = await db().from("users").select("*").eq("auth_user_id", auth.id).maybeSingle();
    return again ? { ok: true, user: again as AppUser, created: false } : { ok: false, error: "db" };
  }
  return { ok: true, user: data as AppUser, created: true };
}

/**
 * Telegram login while signed in with Google/email and no Telegram yet: attach this Telegram account.
 * Returns null when this Telegram account already belongs to another user.
 */
export async function linkTelegram(current: AppUser, t: TelegramIdentity): Promise<AppUser | null> {
  if (await userByTelegramId(t.id)) return null;
  const username = t.username && /^[A-Za-z0-9_]{3,64}$/.test(t.username) ? t.username : null;
  const patch: Record<string, unknown> = { telegram_id: t.id, telegram_username: username };
  if (!current.first_name && t.first_name) patch.first_name = t.first_name.slice(0, 128);
  if (adminIds().has(t.id)) patch.role = "admin";
  const { data, error } = await db().from("users").update(patch).eq("id", current.id).is("telegram_id", null).select("*").maybeSingle();
  return error || !data ? null : (data as AppUser);
}
