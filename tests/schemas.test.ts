import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  AchievementInputSchema,
  OnboardingSchema,
  OpportunityInputSchema,
  OpportunityPatchSchema,
  mergeAndValidate,
  SeedFileSchema,
  UserProfileUpdateSchema,
  daysBetween,
  type OpportunityInput,
} from "../src/lib/schemas";

const L = (s: string) => ({ uz: s, ru: s, en: s });

const valid: OpportunityInput = {
  slug: "test-olympiad",
  type: "olympiad",
  title: L("Test Olympiad"),
  short_description: L("Short."),
  description: L("Longer description."),
  organizer: "Test Org",
  country: "UZ",
  city: null,
  format: "offline",
  level: "national",
  subjects: ["math"],
  grade_min: 9,
  grade_max: 11,
  age_min: null,
  age_max: null,
  open_to_uzbekistan: true,
  cost_type: "free",
  fee_amount: null,
  fee_currency: null,
  funding: null,
  language_requirements: null,
  min_english_level: null,
  eligibility_notes: null,
  application_deadline: "2027-02-01",
  deadline_note: null,
  event_start: null,
  event_end: null,
  is_recurring: true,
  application_mode: "direct",
  typical_deadline_month: null,
  official_url: "https://example.org",
  application_url: null,
  sources: ["https://example.org"],
  last_verified_at: "2026-12-01",
  verification_status: "verified",
  requirements: null,
  requirements_sources: [],
  requirements_verified_at: null,
  tags: [],
  status: "published",
};

const issues = (input: unknown) => {
  const r = OpportunityInputSchema.safeParse(input);
  return r.success ? [] : r.error.issues.map((i) => i.path.join("."));
};

describe("OpportunityInputSchema", () => {
  it("accepts a valid record", () => assert.deepEqual(issues(valid), []));

  it("requires all three languages", () => {
    assert.ok(issues({ ...valid, title: { uz: "a", ru: "b" } }).includes("title.en"));
    assert.ok(issues({ ...valid, title: { uz: "a", ru: "b", en: "  " } }).includes("title.en"));
  });

  it("rejects unknown fields", () => {
    assert.notDeepEqual(issues({ ...valid, foo: 1 }), []);
  });

  it("requires at least one source", () => {
    assert.ok(issues({ ...valid, sources: [] }).includes("sources"));
  });

  it("rejects non-http urls", () => {
    assert.ok(issues({ ...valid, official_url: "ftp://example.org" }).includes("official_url"));
    assert.ok(issues({ ...valid, official_url: "example.org" }).includes("official_url"));
  });

  it("recurring without deadline needs typical month and needs_check", () => {
    const r = issues({ ...valid, application_deadline: null });
    assert.ok(r.includes("typical_deadline_month"));
    assert.ok(r.includes("verification_status"));
    assert.deepEqual(
      issues({ ...valid, application_deadline: null, typical_deadline_month: 2, verification_status: "needs_check" }),
      [],
    );
  });

  it("rolling admission needs no typical month but stays needs_check", () => {
    const rolling = { ...valid, application_deadline: null, tags: ["rolling"] };
    assert.deepEqual(issues({ ...rolling, verification_status: "needs_check" }), []);
    assert.ok(issues(rolling).includes("verification_status"));
  });

  it("checks ranges and fees", () => {
    assert.ok(issues({ ...valid, grade_min: 11, grade_max: 9 }).includes("grade_max"));
    assert.ok(issues({ ...valid, fee_amount: 10 }).includes("fee_amount"));
    assert.ok(issues({ ...valid, cost_type: "paid", fee_amount: 10 }).includes("fee_currency"));
    assert.deepEqual(issues({ ...valid, cost_type: "paid", fee_amount: 10, fee_currency: "USD" }), []);
  });

  it("does not publish records closed to Uzbekistan", () => {
    assert.ok(issues({ ...valid, open_to_uzbekistan: false }).includes("open_to_uzbekistan"));
  });

  it("rejects verification dates in the future", () => {
    assert.ok(issues({ ...valid, last_verified_at: "2999-01-01" }).includes("last_verified_at"));
  });

  it("rejects bad dates and slugs", () => {
    assert.ok(issues({ ...valid, application_deadline: "2027-02-30" }).includes("application_deadline"));
    assert.ok(issues({ ...valid, slug: "Bad Slug" }).includes("slug"));
  });
});

describe("defaults and patches", () => {
  it("nullable fields may be omitted in seed records", () => {
    const { city, fee_amount, deadline_note, ...rest } = valid;
    const r = OpportunityInputSchema.parse(rest);
    assert.equal(r.city, null);
    assert.equal(r.deadline_note, null);
  });

  it("national-team olympiads need no typical deadline month", () => {
    assert.deepEqual(
      issues({ ...valid, application_deadline: null, application_mode: "national_selection", verification_status: "needs_check" }),
      [],
    );
  });

  it("national-team olympiads are verified only with confirmed event dates", () => {
    const team = { ...valid, application_deadline: null, application_mode: "national_selection" as const };
    assert.ok(issues({ ...team, event_start: null, event_end: null }).includes("verification_status"));
    assert.deepEqual(issues({ ...team, event_start: "2027-07-16", event_end: "2027-07-26" }), []);
  });

  it("a patch does not wipe omitted fields", () => {
    const r = mergeAndValidate(valid, { organizer: "New Org" });
    assert.ok(r.success);
    assert.equal(r.data.application_deadline, valid.application_deadline);
    assert.equal(OpportunityPatchSchema.safeParse({ hacker: 1 }).success, false);
  });
});

describe("SeedFileSchema", () => {
  it("rejects duplicate slugs", () => {
    const r = SeedFileSchema.safeParse([valid, valid]);
    assert.equal(r.success, false);
  });
});

describe("user schemas", () => {
  it("never accepts role from the client", () => {
    assert.equal(UserProfileUpdateSchema.safeParse({ role: "admin" }).success, false);
  });

  it("onboarding requires grade, region, at least one interest and goal", () => {
    const ok = {
      language: "uz",
      grade: 10,
      region: "tashkent_city",
      interests: ["physics"],
      goals: ["olympiads"],
      target_countries: [],
      budget_preference: "free_only",
      english_level: null,
    };
    assert.equal(OnboardingSchema.safeParse(ok).success, true);
    assert.equal(OnboardingSchema.safeParse({ ...ok, interests: [] }).success, false);
    assert.equal(OnboardingSchema.safeParse({ ...ok, region: "moscow" }).success, false);
  });

  it("achievement date cannot be in the future", () => {
    const a = { title: "x", type: "olympiad", level: null, result: null, description: null, opportunity_id: null };
    assert.equal(AchievementInputSchema.safeParse({ ...a, date: "2999-01-01" }).success, false);
    assert.equal(AchievementInputSchema.safeParse({ ...a, date: "2025-05-01" }).success, true);
  });
});

describe("date helpers", () => {
  it("daysBetween", () => {
    assert.equal(daysBetween("2026-12-10", "2026-12-17"), 7);
    assert.equal(daysBetween("2026-12-31", "2027-01-01"), 1);
  });
});
