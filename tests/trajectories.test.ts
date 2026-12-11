import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { currentTermIndex, remainingSteps, TrajectorySchema } from "../src/lib/trajectories";

const seed = JSON.parse(readFileSync(new URL("../data/trajectories.json", import.meta.url), "utf8")) as unknown[];
const slugs = new Set(
  ["olympiads", "contests_grants", "scholarships", "summer_programs"].flatMap((f) =>
    (JSON.parse(readFileSync(new URL(`../data/seed/${f}.json`, import.meta.url), "utf8")) as { slug: string; status: string }[])
      .filter((o) => o.status === "published")
      .map((o) => o.slug),
  ),
);

test("trajectories: seed is valid and links only published opportunities", () => {
  for (const raw of seed) {
    const t = TrajectorySchema.parse(raw);
    for (const s of t.steps) if ("opp" in s) assert.ok(slugs.has(s.opp), `${t.slug}: ${s.opp}`);
  }
});

test("trajectories: current half-year from grade and month", () => {
  assert.equal(currentTermIndex(9, "2026-12-11"), 0);
  assert.equal(currentTermIndex(10, "2026-12-11"), 0);
  assert.equal(currentTermIndex(10, "2027-02-01"), 1);
  assert.equal(currentTermIndex(11, "2026-09-01"), 2);
  assert.equal(currentTermIndex(11, "2027-05-01"), 3);
  assert.equal(currentTermIndex(null, "2027-05-01"), 0);
  const steps = TrajectorySchema.parse(seed[0]).steps;
  assert.ok(remainingSteps(steps, 2).every((s) => s.term.startsWith("11")));
});
