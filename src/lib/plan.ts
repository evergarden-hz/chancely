import type { PrepItem } from "./prepare";
import { addDays } from "./schemas/common";

/**
 * Backward plan from the deadline (v2 stage 3). Pure: the site, the Mini App and the cron
 * all go through here, and tests cover it (tests/plan.test.ts).
 */

export const PLAN_STEP_KINDS = [
  "book_test", "take_test", "ask_recommendation", "follow_recommendation",
  "write_essay", "documents", "final_check", "submit", "custom",
] as const;
export type PlanStepKind = (typeof PLAN_STEP_KINDS)[number];

/** Days before the deadline. Test booking 10 weeks ahead: IELTS/SAT slots in Tashkent fill up. */
export const STEP_OFFSET: Record<Exclude<PlanStepKind, "custom">, number> = {
  book_test: 70,
  take_test: 42,
  ask_recommendation: 28,
  write_essay: 21,
  documents: 21,
  follow_recommendation: 14,
  final_check: 3,
  submit: 0,
};

export interface DesiredStep {
  ref: string;
  kind: Exclude<PlanStepKind, "custom">;
  params: Record<string, unknown>;
  due_on: string;
}

export interface PlanStep {
  id: string;
  saved_id: string;
  kind: PlanStepKind;
  ref: string | null;
  title: string | null;
  params: Record<string, unknown>;
  due_on: string;
  due_edited: boolean;
  done_at: string | null;
}

const GAP: PrepItem["status"][] = ["missing", "low", "expired", "over", "partial"];

/** What is still to do for one application, with due dates counted back from the deadline. */
export function buildPlan(items: PrepItem[], deadline: string): DesiredStep[] {
  const due = (kind: DesiredStep["kind"]) => addDays(deadline, -STEP_OFFSET[kind]);
  const steps: DesiredStep[] = [];
  const docs: string[] = [];
  for (const item of items) {
    if (item.kind === "test" && GAP.includes(item.status)) {
      const o = item.options[0]!;
      const params = { test: o.test, min: o.min, alt: item.options.slice(1).map((x) => x.test) };
      steps.push({ ref: `book:${o.test}`, kind: "book_test", params, due_on: due("book_test") });
      steps.push({ ref: `take:${o.test}`, kind: "take_test", params, due_on: due("take_test") });
    } else if (item.kind === "essay" && GAP.includes(item.status)) {
      steps.push({ ref: `essay:${item.index}`, kind: "write_essay", params: { i: item.index, max: item.maxWords }, due_on: due("write_essay") });
    } else if (item.kind === "recommendations") {
      const missing = item.need - item.received - item.asked;
      if (missing > 0) steps.push({ ref: "ask_rec", kind: "ask_recommendation", params: { n: missing }, due_on: due("ask_recommendation") });
      if (item.asked > 0 && item.received < item.need) steps.push({ ref: "follow_rec", kind: "follow_recommendation", params: { n: item.asked }, due_on: due("follow_recommendation") });
    } else if (item.kind === "document" && (item.status === "missing" || item.status === "manual")) {
      docs.push(item.doc);
    }
  }
  if (docs.length) steps.push({ ref: "docs", kind: "documents", params: { docs }, due_on: due("documents") });
  steps.push({ ref: "final", kind: "final_check", params: {}, due_on: due("final_check") });
  steps.push({ ref: "submit", kind: "submit", params: {}, due_on: due("submit") });
  return steps;
}

/**
 * How to bring the stored steps of one application in line with the plan:
 * - new gaps become new steps (a date already past moves to today);
 * - a step whose gap is closed (score added, essay written) is ticked automatically;
 * - dates follow the deadline unless the student moved them or the step is already overdue
 *   (overdue steps are rescheduled by the daily reminder, with a message).
 */
export function diffPlan(existing: PlanStep[], desired: DesiredStep[], today: string) {
  const byRef = new Map(existing.filter((s) => s.ref).map((s) => [s.ref!, s]));
  const want = new Set(desired.map((d) => d.ref));
  const insert: DesiredStep[] = [];
  const move: { id: string; due_on: string; params: Record<string, unknown> }[] = [];
  for (const d of desired) {
    const s = byRef.get(d.ref);
    if (!s) {
      insert.push({ ...d, due_on: d.due_on < today ? today : d.due_on });
      continue;
    }
    if (s.done_at || s.due_edited || s.due_on < today) continue;
    const due_on = d.due_on < today ? today : d.due_on;
    if (due_on !== s.due_on || JSON.stringify(d.params) !== JSON.stringify(s.params)) move.push({ id: s.id, due_on, params: d.params });
  }
  const autoDone = existing.filter((s) => s.ref && !s.done_at && !want.has(s.ref)).map((s) => s.id);
  return { insert, move, autoDone };
}

/** Where a step falls in "My plan": overdue, this week (to Sunday), next week, later. */
export function weekBucket(due: string, today: string): "overdue" | "thisWeek" | "nextWeek" | "later" {
  if (due < today) return "overdue";
  const dow = (new Date(`${today}T00:00:00Z`).getUTCDay() + 6) % 7; // Monday = 0
  const sunday = addDays(today, 6 - dow);
  if (due <= sunday) return "thisWeek";
  if (due <= addDays(sunday, 7)) return "nextWeek";
  return "later";
}

/** An overdue step moves 3 days ahead, never past the deadline. */
export function rescheduleOverdue(deadline: string, today: string): string {
  const soon = addDays(today, 3);
  return soon < deadline ? soon : deadline;
}
