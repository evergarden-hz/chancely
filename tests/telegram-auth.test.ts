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
  assert.deepEqual(verifyInitData(qs, TOKEN, now), { id: 7, first_name: "Malika", username: null, language_code: null });
  assert.equal(verifyInitData(qs.replace("Malika", "Hacker"), TOKEN, now), null);
});

test("mini app initData: language code, missing hash, expiry, wrong token, bad user", () => {
  const user = JSON.stringify({ id: 8, first_name: "Aziz", username: "aziz_uz", language_code: "ru" });
  const f = { auth_date: String(now), user };
  const sign = (x: Record<string, string>, token = TOKEN) => new URLSearchParams({ ...x, hash: signInitData(x, token) }).toString();
  assert.deepEqual(verifyInitData(sign(f), TOKEN, now), { id: 8, first_name: "Aziz", username: "aziz_uz", language_code: "ru" });
  assert.equal(verifyInitData(new URLSearchParams(f).toString(), TOKEN, now), null);
  assert.equal(verifyInitData(sign({ ...f, auth_date: String(now - 25 * 3600) }), TOKEN, now), null);
  assert.equal(verifyInitData(sign(f, "other:token"), TOKEN, now), null);
  // An extra field added after signing breaks the signature.
  assert.equal(verifyInitData(`${sign(f)}&start_param=x`, TOKEN, now), null);
  assert.equal(verifyInitData(sign({ auth_date: String(now), user: "not json" }), TOKEN, now), null);
  assert.equal(verifyInitData(sign({ auth_date: String(now), user: JSON.stringify({ id: -1 }) }), TOKEN, now), null);
  assert.equal(verifyInitData("", TOKEN, now), null);
});
