import assert from "node:assert/strict";
import { test } from "node:test";
import { SignJWT } from "jose";

process.env.SESSION_SECRET ??= "x".repeat(40);
const { createBotLoginToken, readBotLoginToken } = await import("../src/lib/auth/bot-login");

test("bot login link token round-trips and rejects other tokens", async () => {
  const t = await createBotLoginToken("user-1");
  assert.equal(await readBotLoginToken(t), "user-1");
  assert.equal(await readBotLoginToken(t + "x"), null);
  assert.equal(await readBotLoginToken(null), null);
  // A session token (no audience) is not a login link.
  const session = await new SignJWT({}).setProtectedHeader({ alg: "HS256" }).setSubject("user-1").setExpirationTime("1d").sign(new TextEncoder().encode(process.env.SESSION_SECRET));
  assert.equal(await readBotLoginToken(session), null);
});
