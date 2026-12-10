/**
 * Verification of data signed by Telegram.
 *  - Login Widget: https://core.telegram.org/widgets/login#checking-authorization
 *    secret = SHA256(bot_token), hash = HMAC_SHA256(data_check_string, secret)
 *  - Mini App initData: https://core.telegram.org/bots/webapps#validating-data-received-via-the-mini-app
 *    secret = HMAC_SHA256(bot_token, key "WebAppData"), hash = HMAC_SHA256(data_check_string, secret)
 * data_check_string = "key=value" lines sorted by key, without "hash".
 */
import { createHash, createHmac, timingSafeEqual } from "node:crypto";

export const AUTH_MAX_AGE_SECONDS = 24 * 60 * 60;

export interface TelegramIdentity {
  id: number;
  first_name: string | null;
  username: string | null;
  /** Mini App only: the Telegram app's language, used for a brand-new user. */
  language_code?: string | null;
}

function dataCheckString(fields: Record<string, string>): string {
  return Object.keys(fields)
    .filter((k) => k !== "hash")
    .sort()
    .map((k) => `${k}=${fields[k]}`)
    .join("\n");
}

function safeEqualHex(a: string, b: string): boolean {
  if (!/^[0-9a-f]{64}$/i.test(a) || !/^[0-9a-f]{64}$/i.test(b)) return false;
  return timingSafeEqual(Buffer.from(a, "hex"), Buffer.from(b, "hex"));
}

function freshEnough(authDate: string | undefined, nowSec: number): boolean {
  const t = Number(authDate);
  return Number.isInteger(t) && t <= nowSec + 60 && nowSec - t <= AUTH_MAX_AGE_SECONDS;
}

/** Login Widget fields (id, first_name, username, photo_url, auth_date, hash, ...). */
export function verifyLoginWidget(
  fields: Record<string, string>,
  botToken: string,
  nowSec = Math.floor(Date.now() / 1000),
): TelegramIdentity | null {
  const { hash } = fields;
  if (!hash || !botToken || !freshEnough(fields.auth_date, nowSec)) return null;
  const secret = createHash("sha256").update(botToken).digest();
  const expected = createHmac("sha256", secret).update(dataCheckString(fields)).digest("hex");
  if (!safeEqualHex(expected, hash)) return null;
  const id = Number(fields.id);
  if (!Number.isSafeInteger(id) || id <= 0) return null;
  return { id, first_name: fields.first_name ?? null, username: fields.username ?? null };
}

/** Mini App initData query string. */
export function verifyInitData(
  initData: string,
  botToken: string,
  nowSec = Math.floor(Date.now() / 1000),
): TelegramIdentity | null {
  const params = new URLSearchParams(initData);
  const fields: Record<string, string> = {};
  for (const [k, v] of params) fields[k] = v;
  const { hash } = fields;
  if (!hash || !botToken || !freshEnough(fields.auth_date, nowSec)) return null;
  const secret = createHmac("sha256", "WebAppData").update(botToken).digest();
  const expected = createHmac("sha256", secret).update(dataCheckString(fields)).digest("hex");
  if (!safeEqualHex(expected, hash)) return null;
  try {
    const user = JSON.parse(fields.user ?? "null") as { id?: number; first_name?: string; username?: string; language_code?: string } | null;
    if (!user || !Number.isSafeInteger(user.id) || (user.id ?? 0) <= 0) return null;
    return {
      id: user.id!,
      first_name: typeof user.first_name === "string" ? user.first_name : null,
      username: typeof user.username === "string" ? user.username : null,
      language_code: typeof user.language_code === "string" ? user.language_code : null,
    };
  } catch {
    return null;
  }
}

/** Test helper: sign fields like Telegram does. */
export function signLoginWidget(fields: Record<string, string>, botToken: string): string {
  const secret = createHash("sha256").update(botToken).digest();
  return createHmac("sha256", secret).update(dataCheckString(fields)).digest("hex");
}

export function signInitData(fields: Record<string, string>, botToken: string): string {
  const secret = createHmac("sha256", "WebAppData").update(botToken).digest();
  return createHmac("sha256", secret).update(dataCheckString(fields)).digest("hex");
}
