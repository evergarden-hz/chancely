import assert from "node:assert/strict";
import { test } from "node:test";
import { signInitData, signLoginWidget, verifyInitData, verifyLoginWidget } from "../src/lib/auth/telegram";

const TOKEN = "123456:TEST-token";
const now = 1_800_000_000;

test("login widget: valid signature is accepted", () => {
  const f = { id: "42", first_name: "Ali", username: "ali_2010", auth_date: String(now - 60) };
  const r = verifyLoginWidget({ ...f, hash: signLoginWidget(f, TOKEN) }, TOKEN, now);
  assert.deepEqual(r, { id: 42, first_name: "Ali", username: "ali_2010" });
});

test("login widget: tampered field, wrong token or old auth_date is rejected", () => {
  const f = { id: "42", first_name: "Ali", auth_date: String(now - 60) };
  const hash = signLoginWidget(f, TOKEN);
  assert.equal(verifyLoginWidget({ ...f, id: "43", hash }, TOKEN, now), null);
  assert.equal(verifyLoginWidget({ ...f, hash }, "other:token", now), null);
  const old = { ...f, auth_date: String(now - 25 * 3600) };
  assert.equal(verifyLoginWidget({ ...old, hash: signLoginWidget(old, TOKEN) }, TOKEN, now), null);
});

test("mini app initData: valid signature is accepted, tampered rejected", () => {
  const f = { auth_date: String(now), query_id: "AAE", user: JSON.stringify({ id: 7, first_name: "Malika" }) };
  const qs = new URLSearchParams({ ...f, hash: signInitData(f, TOKEN) }).toString();
  assert.deepEqual(verifyInitData(qs, TOKEN, now), { id: 7, first_name: "Malika", username: null });
  assert.equal(verifyInitData(qs.replace("Malika", "Hacker"), TOKEN, now), null);
});
