import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { test } from "node:test";
import { afterLoginPath } from "../src/lib/auth/after-login";
import { newPkce, normalizeEmail, parsePkce } from "../src/lib/auth/pkce";

const enc = (o: unknown) => Buffer.from(JSON.stringify(o)).toString("base64url");

test("PKCE verifier and S256 challenge match (RFC 7636)", () => {
  const { verifier, challenge } = newPkce();
  assert.match(verifier, /^[A-Za-z0-9_-]{43,128}$/);
  assert.equal(challenge, createHash("sha256").update(verifier).digest("base64url"));
  assert.notEqual(newPkce().verifier, verifier);
});

test("PKCE cookie parsing accepts only well-formed state", () => {
  const { verifier } = newPkce();
  assert.deepEqual(parsePkce(enc({ v: verifier, kind: "google", locale: "ru" })), { v: verifier, kind: "google", locale: "ru" });
  assert.equal(parsePkce(enc({ v: verifier, kind: "admin", locale: "ru" })), null);
  assert.equal(parsePkce(enc({ v: "short", kind: "email" })), null);
  assert.equal(parsePkce("not-base64-json"), null);
  assert.equal(parsePkce(undefined), null);
});

test("emails are trimmed, lower-cased and checked", () => {
  assert.equal(normalizeEmail("  Ali@Example.COM "), "ali@example.com");
  assert.equal(normalizeEmail("no-at-sign"), null);
  assert.equal(normalizeEmail("a@b"), null);
  assert.equal(normalizeEmail(null), null);
});

test("after login: saved same-site path, else home or profile for new users", () => {
  assert.equal(afterLoginPath({ onboarding_completed_at: null }, "ru", undefined), "/ru/profile");
  assert.equal(afterLoginPath({ onboarding_completed_at: "2026-01-01" }, "uz", ""), "/uz");
  assert.equal(afterLoginPath({ onboarding_completed_at: null }, "ru", encodeURIComponent("/ru/tracker")), "/ru/tracker");
  assert.equal(afterLoginPath({ onboarding_completed_at: null }, "ru", "//evil.example"), "/ru/profile");
  assert.equal(afterLoginPath({ onboarding_completed_at: null }, "ru", "https://evil.example"), "/ru/profile");
});
