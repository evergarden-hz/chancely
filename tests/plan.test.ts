import assert from "node:assert/strict";
import { test } from "node:test";
import { buildPlan, diffPlan, rescheduleOverdue, weekBucket, type PlanStep } from "../src/lib/plan";
import type { PrepItem } from "../src/lib/prepare";

const items: PrepItem[] = [
  { kind: "test", status: "missing", options: [{ test: "ielts", min: 6.5 }, { test: "toefl", min: 90 }], have: null },
  { kind: "test", status: "ok", options: [{ test: "sat", min: null }], have: null },
  { kind: "document", status: "ok", doc: "transcript" },
  { kind: "document", status: "manual", doc: "photo" },
  { kind: "essay", status: "missing", index: 0, maxWords: 650, matches: [] },
  { kind: "essay", status: "ok", index: 1, maxWords: null, matches: [] },
  { kind: "recommendations", status: "partial", need: 2, received: 0, asked: 1 },
];

test("plan: only what is missing, counted back from the deadline", () => {
  const steps = buildPlan(items, "2027-03-31");
  const by = Object.fromEntries(steps.map((s) => [s.ref, s]));
  assert.deepEqual(Object.keys(by).sort(), ["ask_rec", "book:ielts", "docs", "essay:0", "final", "follow_rec", "submit", "take:ielts"].sort());
  assert.equal(by["book:ielts"]!.due_on, "2027-01-20"); // 10 weeks
  assert.equal(by["take:ielts"]!.due_on, "2027-02-17"); // 6 weeks
  assert.equal(by["ask_rec"]!.due_on, "2027-03-03"); // 4 weeks
  assert.deepEqual(by["ask_rec"]!.params, { n: 1 });
  assert.equal(by["essay:0"]!.due_on, "2027-03-10"); // 3 weeks
  assert.deepEqual(by["docs"]!.params, { docs: ["photo"] });
  assert.equal(by["final"]!.due_on, "2027-03-28"); // 3 days
  assert.equal(by["submit"]!.due_on, "2027-03-31");
});

test("plan: no requirements yet → final check and submit only", () => {
  assert.deepEqual(buildPlan([], "2027-01-10").map((s) => s.ref), ["final", "submit"]);
});

const step = (p: Partial<PlanStep>): PlanStep => ({ id: "s", saved_id: "a", kind: "final_check", ref: "final", title: null, params: {}, due_on: "2027-03-28", due_edited: false, done_at: null, ...p });

test("plan sync: new steps, past dates move to today, closed gaps are ticked", () => {
  const desired = buildPlan(items, "2027-03-31");
  const existing = [
    step({ id: "1", ref: "final" }),
    step({ id: "2", kind: "write_essay", ref: "essay:1", due_on: "2027-03-10" }), // essay 1 is now ok
    step({ id: "3", kind: "custom", ref: null, title: "Mine", due_on: "2027-03-01" }),
  ];
  const d = diffPlan(existing, desired, "2027-02-01");
  assert.deepEqual(d.autoDone, ["2"]);
  assert.ok(!d.insert.some((s) => s.ref === "final"));
  assert.equal(d.insert.find((s) => s.ref === "book:ielts")!.due_on, "2027-02-01"); // 2027-01-20 is past
  assert.equal(d.move.length, 0);
});

test("plan sync: dates follow a new deadline unless the student moved them or it is overdue", () => {
  const desired = buildPlan([], "2027-04-30");
  const today = "2027-02-01";
  assert.deepEqual(diffPlan([step({ id: "1" })], desired, today).move, [{ id: "1", due_on: "2027-04-27", params: {} }]);
  assert.deepEqual(diffPlan([step({ id: "1", due_edited: true })], desired, today).move, []);
  assert.deepEqual(diffPlan([step({ id: "1", due_on: "2027-01-30" })], desired, today).move, []);
  assert.deepEqual(diffPlan([step({ id: "1", done_at: "2027-01-01T00:00:00Z" })], desired, today).move, []);
});

test("plan: week buckets and overdue rescheduling", () => {
  const wed = "2026-12-16"; // Wednesday
  assert.equal(weekBucket("2026-12-15", wed), "overdue");
  assert.equal(weekBucket("2026-12-20", wed), "thisWeek"); // Sunday
  assert.equal(weekBucket("2026-12-21", wed), "nextWeek");
  assert.equal(weekBucket("2026-12-28", wed), "later");
  assert.equal(rescheduleOverdue("2027-01-31", wed), "2026-12-19");
  assert.equal(rescheduleOverdue("2026-12-17", wed), "2026-12-17");
});
