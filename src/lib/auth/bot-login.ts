import { jwtVerify, SignJWT } from "jose";

/**
 * "Log in via the bot": the bot sends the user a short-lived signed link to /api/auth/bot.
 * Works when the Login Widget's confirmation message from Telegram never arrives.
 * The token carries an audience, so it is never accepted as a session cookie (see readSessionToken).
 */
const AUDIENCE = "bot-login";
export const BOT_LOGIN_MINUTES = 10;

function key(): Uint8Array {
  const s = process.env.SESSION_SECRET;
  if (!s || s.length < 32) throw new Error("SESSION_SECRET must be set (32+ characters)");
  return new TextEncoder().encode(s);
}

export async function createBotLoginToken(userId: string): Promise<string> {
  return new SignJWT({})
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(userId)
    .setAudience(AUDIENCE)
    .setIssuedAt()
    .setExpirationTime(`${BOT_LOGIN_MINUTES}m`)
    .sign(key());
}

/** The user id from a valid, unexpired login link token, or null. */
export async function readBotLoginToken(token: string | null | undefined): Promise<string | null> {
  if (!token || token.length > 1000) return null;
  try {
    const { payload } = await jwtVerify(token, key(), { algorithms: ["HS256"], audience: AUDIENCE });
    return typeof payload.sub === "string" ? payload.sub : null;
  } catch {
    return null;
  }
}
