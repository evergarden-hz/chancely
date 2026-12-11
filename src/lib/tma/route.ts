import "server-only";
import { NextResponse } from "next/server";
import { tmaUserFrom } from "../auth/tma";
import { LOCALES } from "../constants";
import { allow } from "../rate-limit";
import type { AppUser, Locale } from "../types";

export const json = (body: unknown, status = 200) =>
  NextResponse.json(body, { status, headers: { "Cache-Control": "private, no-store" } });

export const fail = (error: "unauthorized" | "invalid" | "rate" | "notFound" | "generic", status: number) => json({ error }, status);

/** Run a Mini App API handler for the bearer-token user, with a per-user rate limit. */
export async function withTmaUser(req: Request, handler: (user: AppUser) => Promise<Response>, limit = 120): Promise<Response> {
  const user = await tmaUserFrom(req.headers.get("authorization"));
  if (!user) return fail("unauthorized", 401);
  if (!(await allow(`tma:${user.id}`, limit, 60))) return fail("rate", 429);
  try {
    return await handler(user);
  } catch (e) {
    console.error("tma api error", e instanceof Error ? e.message : e);
    return fail("generic", 500);
  }
}

/** JSON body of at most `max` bytes, or null. */
export async function readJson(req: Request, max = 16_000): Promise<unknown> {
  const text = await req.text().catch(() => "");
  if (!text || text.length > max) return null;
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return null;
  }
}

export function asLocale(v: unknown): Locale | null {
  return typeof v === "string" && (LOCALES as readonly string[]).includes(v) ? (v as Locale) : null;
}
