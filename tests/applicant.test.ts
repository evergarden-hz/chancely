import assert from "node:assert/strict";
import { test } from "node:test";
import { ApplicantProfileSchema, countWords, TestScoreSchema } from "../src/lib/schemas/applicant";

const empty = { legal_first_name: null, legal_last_name: null, citizenship: null, city: null, contact_email: null, contact_phone: null, school_name: null, grade_avg: null, grades: {} };

test("applicant profile: Latin names only, grades 1..5 for known years and subjects", () => {
  assert.ok(ApplicantProfileSchema.safeParse({ ...empty, legal_first_name: "O'g'iloy", grades: { "10": { math: 5 } } }).success);
  assert.ok(!ApplicantProfileSchema.safeParse({ ...empty, legal_first_name: "Азиз" }).success);
  assert.ok(!ApplicantProfileSchema.safeParse({ ...empty, grades: { "10": { math: 6 } } }).success);
  assert.ok(!ApplicantProfileSchema.safeParse({ ...empty, grades: { "7": { math: 5 } } }).success);
  assert.ok(!ApplicantProfileSchema.safeParse({ ...empty, passport_number: "AA1234567" }).success, "no passport number field");
});

test("test score: 'other' needs a name, expiry not before the test date", () => {
  const base = { test: "ielts", test_name: null, score: 6.5, sub_scores: null, taken_on: "2026-05-01", valid_until: "2028-05-01" };
  assert.ok(TestScoreSchema.safeParse(base).success);
  assert.ok(!TestScoreSchema.safeParse({ ...base, test: "other" }).success);
  assert.ok(!TestScoreSchema.safeParse({ ...base, valid_until: "2026-01-01" }).success);
});

test("word count matches what portals count", () => {
  assert.equal(countWords(""), 0);
  assert.equal(countWords("  Hello,   world!\nI am  Aziz. "), 5);
});
