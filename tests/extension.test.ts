import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import vm from "node:vm";
import { crc32, zip } from "../src/lib/zip";

// extension/match.js is a plain browser script that sets globalThis.GoChanceMatch.
const ctx: { GoChanceMatch?: Record<string, (...a: unknown[]) => unknown> } = {};
vm.createContext(ctx);
vm.runInContext(readFileSync("extension/match.js", "utf8"), ctx);
const M = ctx.GoChanceMatch!;
type D = Partial<Record<"tag" | "type" | "name" | "id" | "autocomplete" | "label" | "placeholder" | "aria", string>> & { disabled?: boolean; readOnly?: boolean; hidden?: boolean };
const field = (d: D) => ({ tag: "input", type: "text", ...d });
const key = (d: D) => M.keyFor!(field(d));
const skip = (d: D) => M.skip!(field(d));

test("extension: never touches passwords, payment, codes, hidden or file fields", () => {
  assert.equal(skip({ type: "password", label: "Email" }), true);
  assert.equal(skip({ autocomplete: "cc-number", label: "Number" }), true);
  assert.equal(skip({ autocomplete: "billing cc-exp" }), true);
  assert.equal(skip({ autocomplete: "one-time-code" }), true);
  assert.equal(skip({ name: "cardNumber" }), true);
  assert.equal(skip({ label: "CVV" }), true);
  assert.equal(skip({ label: "Пароль" }), true);
  assert.equal(skip({ type: "hidden", name: "email" }), true);
  assert.equal(skip({ type: "file", label: "Passport scan" }), true);
  assert.equal(skip({ type: "submit" }), true);
  assert.equal(skip({ type: "checkbox", label: "I agree" }), true);
  assert.equal(skip({ label: "Email", disabled: true }), true);
  assert.equal(skip({ label: "Email", hidden: true }), true);
  assert.equal(skip({ type: "email", label: "Email" }), false);
  assert.equal(skip({ tag: "textarea", type: "", label: "School" }), false);
});

test("extension: matches fields by autocomplete, label, placeholder and name", () => {
  assert.equal(key({ autocomplete: "given-name" }), "first_name");
  assert.equal(key({ autocomplete: "section-a family-name" }), "last_name");
  assert.equal(key({ label: "First Name *" }), "first_name");
  assert.equal(key({ label: "Фамилия" }), "last_name");
  assert.equal(key({ label: "Имя" }), "first_name");
  assert.equal(key({ label: "Full name (as in passport)" }), "full_name");
  assert.equal(key({ label: "Name" }), "full_name");
  assert.equal(key({ label: "ФИО" }), "full_name");
  assert.equal(key({ name: "applicantEmail" }), "email");
  assert.equal(key({ placeholder: "E-mail address" }), "email");
  assert.equal(key({ name: "phone_number" }), "phone");
  assert.equal(key({ label: "Name of your school" }), "school");
  assert.equal(key({ label: "Country of citizenship" }), "country");
  assert.equal(key({ label: "IELTS overall score" }), "test_ielts");
  assert.equal(key({ label: "SAT score" }), "test_sat");
  assert.equal(key({ label: "GPA" }), "gpa");
  assert.equal(key({ label: "City" }), "city");
});

test("extension: leaves alone what is not the applicant's own data", () => {
  assert.equal(key({ label: "Parent's email" }), null);
  assert.equal(key({ label: "Name of your teacher" }), null);
  assert.equal(key({ label: "Имя родителя" }), null);
  assert.equal(key({ label: "Country code" }), "phone_code"); // not in the profile: reported as not filled
  assert.equal(key({ label: "Why do you want to join?" }), null);
  assert.equal(key({ label: "Contact person" }), null);
  assert.equal(key({ label: "Saturday availability" }), null);
});

test("extension: select options match by text or value", () => {
  const opts = [{ value: "", text: "Choose" }, { value: "UZ", text: "Uzbekistan" }, { value: "KZ", text: "Kazakhstan" }];
  assert.equal(M.optionIndex!(opts, "uzbekistan"), 1);
  assert.equal(M.optionIndex!(opts, "KZ"), 2);
  assert.equal(M.optionIndex!(opts, "Narnia"), -1);
});

test("zip: stored entries with correct CRC can be read back", () => {
  const data = new TextEncoder().encode("hello, мир");
  const z = zip([{ name: "a/b.txt", data }]);
  const v = new DataView(z.buffer);
  assert.equal(v.getUint32(0, true), 0x04034b50);
  assert.equal(v.getUint32(14, true), crc32(data));
  assert.equal(crc32(new TextEncoder().encode("123456789")), 0xcbf43926);
  const nameLen = v.getUint16(26, true);
  assert.equal(new TextDecoder().decode(z.slice(30, 30 + nameLen)), "a/b.txt");
  assert.deepEqual(z.slice(30 + nameLen, 30 + nameLen + data.length), data);
  assert.equal(v.getUint32(z.length - 22, true), 0x06054b50);
});
