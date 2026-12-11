import "server-only";
import { jwtVerify, SignJWT } from "jose";
import { db } from "../db/client";
import type { AppUser } from "../types";

/**
 * Mini App sessions. The Mini App runs inside Telegram's WebView or, on web.telegram.org, inside an
 * iframe where third-party cookies are often blocked. So instead of the site's cookie it gets a short
 * bearer token in exchange for verified initData, keeps it in memory and sends it with each API call.
 */
const AUDIENCE = "tma";
export const TMA_TOKEN_HOURS = 12;

function secret(): Uint8Array {
  const s = process.env.SESSION_SECRET;
  if (!s || s.length < 32) throw new Error("SESSION_SECRET must be set (32+ characters)");
  return new TextEncoder().encode(s);
}

export async function createTmaToken(userId: string): Promise<string> {
  return new SignJWT({})
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(userId)
    .setAudience(AUDIENCE)
    .setIssuedAt()
    .setExpirationTime(`${TMA_TOKEN_HOURS}h`)
    .sign(secret());
}

/** User id from an `Authorization: Bearer` Mini App token (site cookies are not accepted here, and vice versa). */
export async function readTmaToken(header: string | null): Promise<string | null> {
  const token = header?.match(/^Bearer ([A-Za-z0-9._-]{20,2000})$/)?.[1];
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secret(), { algorithms: ["HS256"], audience: AUDIENCE });
    return typeof payload.sub === "string" ? payload.sub : null;
  } catch {
    return null;
  }
}

export async function tmaUserFrom(header: string | null): Promise<AppUser | null> {
  const id = await readTmaToken(header);
  if (!id) return null;
  const { data } = await db().from("users").select("*").eq("id", id).maybeSingle();
  return (data as AppUser | null) ?? null;
}
