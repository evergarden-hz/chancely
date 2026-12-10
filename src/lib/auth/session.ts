import "server-only";
import { jwtVerify, SignJWT } from "jose";
import { cookies } from "next/headers";
import { cache } from "react";
import { db } from "../db/client";
import type { AppUser } from "../types";
import type { TelegramIdentity } from "./telegram";

export const SESSION_COOKIE = "gc_session";
const SESSION_DAYS = 30;

function secret(): Uint8Array {
  const s = process.env.SESSION_SECRET;
  if (!s || s.length < 32) throw new Error("SESSION_SECRET must be set (32+ characters)");
  return new TextEncoder().encode(s);
}

export async function createSessionToken(userId: string): Promise<string> {
  return new SignJWT({})
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(userId)
    .setIssuedAt()
    .setExpirationTime(`${SESSION_DAYS}d`)
    .sign(secret());
}

export async function readSessionToken(token: string | undefined): Promise<string | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secret(), { algorithms: ["HS256"] });
    return typeof payload.sub === "string" ? payload.sub : null;
  } catch {
    return null;
  }
}

export async function setSessionCookie(userId: string): Promise<void> {
  (await cookies()).set(SESSION_COOKIE, await createSessionToken(userId), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_DAYS * 24 * 60 * 60,
  });
}

export async function clearSessionCookie(): Promise<void> {
  (await cookies()).delete(SESSION_COOKIE);
}

/** The signed-in user (fresh from the DB), or null. Cached per request. */
export const getCurrentUser = cache(async (): Promise<AppUser | null> => {
  const id = await readSessionToken((await cookies()).get(SESSION_COOKIE)?.value);
  if (!id) return null;
  const { data } = await db().from("users").select("*").eq("id", id).maybeSingle();
  return (data as AppUser | null) ?? null;
});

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
