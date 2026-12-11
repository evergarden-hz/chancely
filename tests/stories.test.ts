import assert from "node:assert/strict";
import { test } from "node:test";
import { StoryInputSchema } from "../src/lib/schemas/story";

const base = { opportunity_slug: "stanford-sumac", outcome: "admitted", year: "2026", scores: "", essay: "", mistakes: "", advice: "Start early and ask teachers in September.", show_name: false, display_name: "", consent: true };

test("stories: consent is required and empty optional fields become null", () => {
  const s = StoryInputSchema.parse(base);
  assert.equal(s.scores, null);
  assert.equal(s.year, 2026);
  assert.equal(StoryInputSchema.safeParse({ ...base, consent: false }).success, false);
});

test("stories: a shown name must be given, advice must be meaningful", () => {
  assert.equal(StoryInputSchema.safeParse({ ...base, show_name: true }).success, false);
  assert.equal(StoryInputSchema.safeParse({ ...base, show_name: true, display_name: "Aziz" }).success, true);
  assert.equal(StoryInputSchema.safeParse({ ...base, advice: "ok" }).success, false);
});
