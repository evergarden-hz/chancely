import assert from "node:assert/strict";
import { test } from "node:test";
import { fitsGrade, matchOpportunity, rankOpportunities, type MatchOpportunity, type MatchProfile } from "../src/lib/matching";

const base: MatchOpportunity = {
  type: "olympiad", subjects: ["physics"], grade_min: 9, grade_max: 11, age_min: null, age_max: null,
  open_to_uzbekistan: true, country: "UZ", cost_type: "free", funding: null, min_english_level: null,
  deadline_state: "open", days_left: 30,
};
const profile: MatchProfile = {
  grade: 10, interests: ["physics"], goals: ["olympiads"], target_countries: [], budget_preference: "any", english_level: "b1",
};

test("perfect match scores 100 with grade, subject and goal reasons", () => {
  const r = matchOpportunity(base, profile);
  assert.equal(r.eligible, true);
  assert.equal(r.score, 100);
  assert.deepEqual(r.reasons.map((x) => x.key), ["grade", "subject", "goal"]);
  assert.equal(r.reasons[1]?.subject, "physics");
});

test("grade outside the range is not eligible", () => {
  assert.equal(matchOpportunity({ ...base, grade_min: 11 }, profile).eligible, false);
});

test("age range is checked through the grade", () => {
  assert.equal(fitsGrade({ grade_min: null, grade_max: null, age_min: 16, age_max: 18 }, 10), true); // 16-17
  assert.equal(fitsGrade({ grade_min: null, grade_max: null, age_min: 18, age_max: 19 }, 9), false); // 15-16
});

test("free-only budget hides paid programmes but keeps fully funded ones", () => {
  const p = { ...profile, budget_preference: "free_only" as const };
  assert.equal(matchOpportunity({ ...base, cost_type: "paid" }, p).eligible, false);
  assert.equal(matchOpportunity({ ...base, cost_type: null, funding: "full" }, p).eligible, true);
});

test("closed one-off programmes are not recommended; awaiting next cycle is", () => {
  assert.equal(matchOpportunity({ ...base, deadline_state: "closed" }, profile).eligible, false);
  assert.equal(matchOpportunity({ ...base, deadline_state: "awaiting_next_cycle", days_left: null }, profile).eligible, true);
});

test("english requirement above the student's level lowers the score", () => {
  const ok = matchOpportunity({ ...base, min_english_level: "b1" }, profile).score;
  const low = matchOpportunity({ ...base, min_english_level: "c1" }, profile).score;
  assert.ok(low < ok);
});

test("ranking puts the better match first and drops ineligible ones", () => {
  const items = [
    { ...base, subjects: ["biology" as const], id: "b" },
    { ...base, id: "a" },
    { ...base, grade_max: 9, id: "x" },
  ];
  assert.deepEqual(rankOpportunities(items, profile).map((o) => o.id), ["a", "b"]);
});
