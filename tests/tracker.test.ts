import assert from "node:assert/strict";
import { test } from "node:test";
import { trackerRemindersDue } from "../src/lib/deadline";
import { SavedOpportunityUpsertSchema } from "../src/lib/schemas";

test("tracker reminders: interview the day before, results on the day", () => {
  const today = "2026-12-11";
  assert.deepEqual(trackerRemindersDue({ interview_on: "2026-12-12", results_on: null }, today), [{ kind: "interview", date: "2026-12-12" }]);
  assert.deepEqual(trackerRemindersDue({ interview_on: "2026-12-11", results_on: "2026-12-11" }, today), [{ kind: "results", date: "2026-12-11" }]);
  assert.deepEqual(trackerRemindersDue({ interview_on: "2026-12-14", results_on: "2026-12-10" }, today), []);
  // Month boundary.
  assert.deepEqual(trackerRemindersDue({ interview_on: "2027-01-01", results_on: null }, "2026-12-31").length, 1);
});

test("tracker update: dates and outcome are validated", () => {
  const id = "5f0c2a52-8b1e-4c7d-9a3e-2b6f1d0e4a11";
  assert.ok(SavedOpportunityUpsertSchema.safeParse({ opportunity_id: id, interview_on: "2026-12-20", outcome: "accepted" }).success);
  assert.ok(SavedOpportunityUpsertSchema.safeParse({ opportunity_id: id, interview_on: null, outcome: null }).success);
  assert.ok(!SavedOpportunityUpsertSchema.safeParse({ opportunity_id: id, interview_on: "" }).success);
  assert.ok(!SavedOpportunityUpsertSchema.safeParse({ opportunity_id: id, outcome: "maybe" }).success);
});

test("plan message: today's steps and moved ones, grouped by application", async () => {
  const { planText } = await import("../src/bot/plan-text");
  const text = planText("ru", [{ opp: "Yale <YYGS>", step: "Сдать IELTS" }], [{ opp: "Yale <YYGS>", step: "Эссе 1", date: "2026-12-20" }]);
  assert.match(text, /План на сегодня/);
  assert.match(text, /<b>Yale &lt;YYGS&gt;<\/b>\n• Сдать IELTS/);
  assert.match(text, /перенёс:\n\n<b>Yale &lt;YYGS&gt;<\/b>\n• Эссе 1 — до 20 декабря/);
  assert.equal(planText("ru", [], []), "");
});
