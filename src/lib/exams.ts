import { EXAM_SCHEDULES } from "./constants";
import { STEP_OFFSET } from "./plan";
import type { Requirements } from "./schemas/requirements";
import { addDays, daysBetween } from "./schemas/common";
import type { LocalizedText } from "./types";

/**
 * Exam calendar (v2 stage 5). Pure: the site, the Mini App and the cron go through here,
 * tests cover it (tests/exams.test.ts).
 */

export type ExamSchedule = (typeof EXAM_SCHEDULES)[number];

export interface Exam {
  test: string;
  schedule: ExamSchedule;
  booking_url: string;
  note: LocalizedText;
  sources: string[];
  verified_at: string;
  source_changed_at: string | null;
}

export interface ExamSession {
  id: string;
  test: string;
  exam_date: string;
  registration_deadline: string | null;
  late_deadline: string | null;
  anticipated: boolean;
}

export interface ExamPlan {
  id: string;
  test: string;
  session_id: string | null;
  own_date: string | null;
  registered: boolean;
}

/** Last day to register: the late deadline if there is one. */
export const lastRegistration = (s: ExamSession) => s.late_deadline ?? s.registration_deadline;

/** Sessions still ahead whose registration is open, or not open yet (anticipated). */
export function upcomingSessions(sessions: ExamSession[], today: string): ExamSession[] {
  return sessions
    .filter((s) => s.exam_date >= today && (s.anticipated || (lastRegistration(s) ?? s.exam_date) >= today))
    .sort((a, b) => a.exam_date.localeCompare(b.exam_date));
}

/** The test should be taken by this day to have the score for the deadline (same rule as the plan). */
export const takeBy = (deadline: string) => addDays(deadline, -STEP_OFFSET.take_test);

/** The latest session still open that is early enough for the deadline. */
export function sessionFor(sessions: ExamSession[], deadline: string, today: string): ExamSession | null {
  const by = takeBy(deadline);
  return upcomingSessions(sessions, today).filter((s) => s.exam_date <= by).at(-1) ?? null;
}

export interface ExamNeed {
  test: string;
  /** Applications that accept this test. */
  apps: number;
  /** Highest minimum among them (null when none states one). */
  min: number | null;
  /** The nearest deadline among them that is still ahead. */
  deadline: string | null;
  /** The student's best score, if any. */
  best: number | null;
  /** The best score reaches the highest minimum (or a score exists and no minimum is stated). */
  enough: boolean;
}

/**
 * "IELTS 6.5+ is needed in 3 of your 4 applications": what tests the saved applications ask for,
 * against the scores in "Data for applications".
 */
export function requirementSummary(
  apps: { deadline: string | null; requirements: Requirements | null }[],
  scores: { test: string; score: number }[],
  today: string,
): ExamNeed[] {
  const needs = new Map<string, ExamNeed>();
  for (const a of apps) {
    const seen = new Set<string>();
    for (const req of a.requirements?.tests ?? []) {
      for (const o of req.any_of) {
        if (o.test === "other") continue;
        const n = needs.get(o.test) ?? { test: o.test, apps: 0, min: null, deadline: null, best: null, enough: false };
        if (!seen.has(o.test)) n.apps++;
        seen.add(o.test);
        if (o.min !== null) n.min = Math.max(n.min ?? 0, o.min);
        if (a.deadline && a.deadline >= today && (!n.deadline || a.deadline < n.deadline)) n.deadline = a.deadline;
        needs.set(o.test, n);
      }
    }
  }
  for (const n of needs.values()) {
    const mine = scores.filter((s) => s.test === n.test).map((s) => s.score);
    n.best = mine.length ? Math.max(...mine) : null;
    n.enough = n.best !== null && (n.min === null || n.best >= n.min);
  }
  return [...needs.values()].sort((a, b) => b.apps - a.apps || (a.deadline ?? "9").localeCompare(b.deadline ?? "9"));
}

export type ExamReminderKind = "exam_reg" | "exam_late" | "exam_day";

/** Registration closes in 7 days / tomorrow (unless already registered); the exam is tomorrow. */
export function examRemindersDue(plan: ExamPlan, session: ExamSession | null, today: string): { kind: ExamReminderKind; date: string; days: number }[] {
  const out: { kind: ExamReminderKind; date: string; days: number }[] = [];
  if (session && !plan.registered && !session.anticipated) {
    const reg = session.registration_deadline;
    if (reg && [7, 1].includes(daysBetween(today, reg))) out.push({ kind: "exam_reg", date: reg, days: daysBetween(today, reg) });
    const late = session.late_deadline;
    if (late && late !== reg && daysBetween(today, late) === 1) out.push({ kind: "exam_late", date: late, days: 1 });
  }
  const day = session?.exam_date ?? plan.own_date;
  if (day && daysBetween(today, day) === 1) out.push({ kind: "exam_day", date: day, days: 1 });
  return out;
}

const MONTH = "(?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|June?|July?|Aug(?:ust)?|Sep(?:t(?:ember)?)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)\\.?";
const DATE_RE = new RegExp(`${MONTH}\\s+\\d{1,2}(?:,\\s*\\d{4})?|\\d{1,2}\\s+${MONTH}(?:\\s+\\d{4})?|\\d{4}-\\d{2}-\\d{2}|\\d{1,2}\\.\\d{1,2}\\.\\d{4}`, "gi");

/**
 * The dates written on an official page, as the weekly check compares them. Dates only:
 * the rest of the page (scripts, banners, cookie notices) changes too often to compare.
 * Falls back to the page text when it has no dates at all.
 */
export function datesOnPage(html: string): string[] {
  const text = html
    .replace(/<(script|style|noscript)[^>]*>[\s\S]*?<\/\1>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/\s+/g, " ");
  const dates = [...new Set((text.match(DATE_RE) ?? []).map((d) => d.replace(/\s+/g, " ").toLowerCase()))].sort();
  return dates.length ? dates : [text.trim()];
}
