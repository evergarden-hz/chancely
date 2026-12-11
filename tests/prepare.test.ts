import assert from "node:assert/strict";
import { test } from "node:test";
import { checkRequirements, type PrepInput } from "../src/lib/prepare";
import { RequirementsSchema } from "../src/lib/schemas/requirements";

const L = (s: string) => ({ uz: s, ru: s, en: s });
const req = RequirementsSchema.parse({
  documents: ["transcript", "passport", "photo"],
  tests: [{ any_of: [{ test: "ielts", min: 6.5 }, { test: "toefl", min: 90 }] }, { any_of: [{ test: "sat", min: null }], required: false }],
  essays: [{ prompt: L("Why this programme?"), max_words: 10, tags: ["why_major"] }],
  recommendations: 2,
});
const empty: PrepInput = { hasLegalName: false, tests: [], essays: [], recommenders: [], documentKinds: [], achievements: 0 };

test("nothing filled: every counted item is missing, optional and manual items don't count", () => {
  const r = checkRequirements(req, empty, "2027-01-05", "2026-12-11");
  assert.deepEqual(r.items.map((i) => i.status), ["missing", "optional", "missing", "missing", "manual", "missing", "missing"]);
  assert.equal(r.done, 0);
  assert.equal(r.total, 5);
});

test("test score: any option counts; too low, expired before the deadline", () => {
  const t = (test: string, score: number, valid_until: string | null = null) => ({ test, test_name: null, score, valid_until });
  const at = (tests: PrepInput["tests"]) => checkRequirements(req, { ...empty, tests }, "2027-01-05", "2026-12-11").items[0]?.status;
  assert.equal(at([t("toefl", 95)]), "ok");
  assert.equal(at([t("ielts", 6)]), "low");
  assert.equal(at([t("ielts", 7, "2026-12-31")]), "expired");
  assert.equal(at([t("ielts", 6), t("ielts", 7, "2028-01-01")]), "ok");
});

test("essays match by tag and respect the word limit; recommendations count received and asked", () => {
  const a: PrepInput = {
    ...empty,
    hasLegalName: true,
    documentKinds: ["transcript"],
    essays: [{ id: "1", title: "Why CS", tags: ["why_major"], words: 12 }, { id: "2", title: "Me", tags: ["about_me"], words: 5 }],
    recommenders: [{ status: "received" }, { status: "asked" }],
  };
  const r = checkRequirements(req, a, null, "2026-12-11");
  const essay = r.items.find((i) => i.kind === "essay");
  assert.equal(essay?.status, "over");
  assert.equal(essay?.kind === "essay" && essay.matches.length, 1);
  assert.equal(r.items.find((i) => i.kind === "recommendations")?.status, "partial");
  assert.equal(r.done, 2); // transcript + passport data
});

test("a prompt without tags only takes drafts tagged other", () => {
  const r2 = RequirementsSchema.parse({ essays: [{ prompt: L("3 things"), max_words: 150 }] });
  const a = { ...empty, essays: [{ id: "1", title: "Why CS", tags: ["why_major"], words: 20 }] };
  assert.equal(checkRequirements(r2, a, null, "2026-12-11").items[0]?.status, "missing");
  const b = { ...empty, essays: [{ id: "2", title: "Me", tags: ["other"], words: 20 }] };
  assert.equal(checkRequirements(r2, b, null, "2026-12-11").items[0]?.status, "ok");
});
