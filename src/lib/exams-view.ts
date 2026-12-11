import "server-only";
import { createHash } from "node:crypto";
import { z } from "zod";
import { TEST_KINDS } from "./constants";
import { db, must } from "./db/client";
import { datesOnPage, requirementSummary, sessionFor, upcomingSessions, type Exam, type ExamPlan, type ExamSession } from "./exams";
import { formatDate } from "./format";
import { testName } from "./prepare-view";
import { addDays, isoDate, todayInTashkent } from "./schemas/common";
import { trackerItems } from "./tracker";
import { translator } from "./translator";
import { tr, type Locale } from "./types";

/**
 * Everything the exam calendar shows, already in the user's language, so the site page
 * and the Mini App render the same thing from one place.
 */

const EXAM_COLS = "test, schedule, booking_url, note, sources, verified_at, source_changed_at";
const SESSION_COLS = "id, test, exam_date, registration_deadline, late_deadline, anticipated";

export interface SessionRow {
  id: string;
  date: string;
  dateText: string;
  /** "Registration until 19 Feb (late until 23 Feb)" or "Registration not open yet". */
  registration: string;
  /** Registration closes within 14 days. */
  soon: boolean;
}

export interface ExamCard {
  test: string;
  name: string;
  schedule: Exam["schedule"];
  note: string;
  bookingUrl: string;
  source: string;
  verified: string;
  sessions: SessionRow[];
  plan: (ExamPlan & { dateText: string | null }) | null;
  /** From the saved applications: "needed in 3 applications, 7+", the student's best score. */
  need: { apps: number; min: number | null; deadline: string | null; best: number | null; enough: boolean; suggest: SessionRow | null } | null;
}

function sessionRow(s: ExamSession, locale: Locale, today: string): SessionRow {
  const t = translator(locale);
  const d = (x: string) => formatDate(x, locale, { year: undefined });
  let registration = t("exams.regNotOpen");
  if (!s.anticipated && s.registration_deadline) {
    registration = s.registration_deadline >= today ? t("exams.regUntil", { date: d(s.registration_deadline) }) : t("exams.regClosed");
    if (s.late_deadline && s.late_deadline >= today) registration += ` ${t("exams.lateUntil", { date: d(s.late_deadline) })}`;
  }
  const last = s.late_deadline ?? s.registration_deadline;
  return {
    id: s.id,
    date: s.exam_date,
    dateText: formatDate(s.exam_date, locale),
    registration,
    soon: !s.anticipated && !!last && last >= today && last <= addDays(today, 14),
  };
}

/** The calendar; with a user, also their plans and what their saved applications need. */
export async function examsFor(userId: string | null, locale: Locale, today = todayInTashkent()) {
  const t = translator(locale);
  const [exams, sessions, plans, items, scores] = await Promise.all([
    db().from("exams").select(EXAM_COLS).order("test"),
    db().from("exam_sessions").select(SESSION_COLS).gte("exam_date", today).order("exam_date"),
    userId ? db().from("exam_plans").select("id, test, session_id, own_date, registered").eq("user_id", userId) : null,
    userId ? trackerItems(userId) : [],
    userId ? db().from("test_scores").select("test, score").eq("user_id", userId) : null,
  ]);
  const allSessions = must(sessions) as ExamSession[];
  const myPlans = plans ? (must(plans) as ExamPlan[]) : [];
  const active = items.filter((i) => i.status === "interested" || i.status === "preparing");
  const needs = requirementSummary(
    active.map((i) => ({ deadline: i.opportunity?.application_deadline ?? null, requirements: i.opportunity?.requirements ?? null })),
    scores ? (must(scores) as { test: string; score: number | string }[]).map((s) => ({ test: s.test, score: Number(s.score) })) : [],
    today,
  );
  const order = (e: Exam) => {
    const i = needs.findIndex((n) => n.test === e.test);
    return i === -1 ? 100 + TEST_KINDS.indexOf(e.test as (typeof TEST_KINDS)[number]) : i;
  };
  const cards: ExamCard[] = (must(exams) as Exam[])
    .sort((a, b) => order(a) - order(b))
    .map((e) => {
      const own = allSessions.filter((s) => s.test === e.test);
      const plan = myPlans.find((p) => p.test === e.test) ?? null;
      const planned = plan ? (own.find((s) => s.id === plan.session_id)?.exam_date ?? plan.own_date) : null;
      const n = needs.find((x) => x.test === e.test);
      const suggest = n?.deadline ? sessionFor(own, n.deadline, today) : null;
      return {
        test: e.test,
        name: testName(t, e.test),
        schedule: e.schedule,
        note: tr(e.note, locale),
        bookingUrl: e.booking_url,
        source: e.sources[0]!,
        verified: formatDate(e.verified_at, locale),
        sessions: upcomingSessions(own, today).map((s) => sessionRow(s, locale, today)),
        plan: plan ? { ...plan, dateText: planned ? formatDate(planned, locale) : null } : null,
        need: n ? { apps: n.apps, min: n.min, deadline: n.deadline ? formatDate(n.deadline, locale) : null, best: n.best, enough: n.enough, suggest: suggest ? sessionRow(suggest, locale, today) : null } : null,
      };
    });
  // Tests the applications ask for that have no calendar yet (TOEFL, ACT...): named in the summary only.
  const other = needs.filter((n) => !cards.some((c) => c.test === n.test)).map((n) => ({ name: testName(t, n.test), apps: n.apps, min: n.min }));
  return { cards, other, applications: active.length };
}
export type ExamsView = Awaited<ReturnType<typeof examsFor>>;

// ---- changes from the student (site actions and the Mini App API) ----

const Test = z.enum(TEST_KINDS).exclude(["other"]);
export const ExamPlanInput = z.discriminatedUnion("action", [
  // session_id: a published session; own_date: the student's date (on-demand tests); neither: "will take, date unknown".
  z.strictObject({ action: z.literal("plan"), test: Test, session_id: z.uuid().nullable().default(null), own_date: isoDate.nullable().default(null) }),
  z.strictObject({ action: z.literal("registered"), test: Test, registered: z.boolean() }),
  z.strictObject({ action: z.literal("remove"), test: Test }),
]);

export async function changeExamPlan(userId: string, input: z.infer<typeof ExamPlanInput>): Promise<boolean> {
  const own = () => db().from("exam_plans");
  switch (input.action) {
    case "plan": {
      if (input.session_id && input.own_date) return false;
      // A new session means a new registration.
      const { data: prev } = await own().select("session_id, own_date, registered").eq("user_id", userId).eq("test", input.test).maybeSingle();
      const same = prev && prev.session_id === input.session_id && prev.own_date === input.own_date;
      return !(
        await own().upsert(
          { user_id: userId, test: input.test, session_id: input.session_id, own_date: input.own_date, registered: same ? prev.registered : false },
          { onConflict: "user_id,test" },
        )
      ).error;
    }
    case "registered":
      return !(await own().update({ registered: input.registered }).eq("user_id", userId).eq("test", input.test)).error;
    case "remove":
      return !(await own().delete().eq("user_id", userId).eq("test", input.test)).error;
  }
}

// ---- weekly source check and admin ----

/** Fetch each exam's official page; when the dates on it change, flag the exam for the admin. */
export async function checkExamSources(): Promise<{ checked: number; changed: string[]; failed: string[] }> {
  const exams = must(await db().from("exams").select("test, sources, source_hash")) as { test: string; sources: string[]; source_hash: string | null }[];
  const out = { checked: 0, changed: [] as string[], failed: [] as string[] };
  // In parallel, 10 s each: the digest that follows needs the rest of the cron's 60 s.
  await Promise.all(
    exams.map(async (e) => {
      try {
        const res = await fetch(e.sources[0]!, { signal: AbortSignal.timeout(10_000), headers: { "user-agent": "Mozilla/5.0 (compatible; GoChanceBot/1.0)" } });
        if (!res.ok) throw new Error(String(res.status));
        const hash = createHash("sha256").update(datesOnPage(await res.text()).join("\n")).digest("hex");
        out.checked++;
        if (hash === e.source_hash) return;
        // The first fingerprint is a baseline, not a change.
        const patch = e.source_hash ? { source_hash: hash, source_changed_at: new Date().toISOString() } : { source_hash: hash };
        if (e.source_hash) out.changed.push(e.test);
        await db().from("exams").update(patch).eq("test", e.test);
      } catch {
        out.failed.push(e.test);
      }
    }),
  );
  return out;
}

/** Exams whose official page changed since the admin last checked them. */
export async function examsToCheck(): Promise<{ test: string; source: string; changed: string }[]> {
  const rows = must(await db().from("exams").select("test, sources, source_changed_at").not("source_changed_at", "is", null)) as {
    test: string;
    sources: string[];
    source_changed_at: string;
  }[];
  return rows.map((r) => ({ test: r.test, source: r.sources[0]!, changed: r.source_changed_at.slice(0, 10) }));
}

export const ExamAdminInput = z.discriminatedUnion("action", [
  z.strictObject({ action: z.literal("verified"), test: Test }),
  z.strictObject({
    action: z.literal("add_session"),
    test: Test,
    exam_date: isoDate,
    registration_deadline: isoDate.nullable().default(null),
    late_deadline: isoDate.nullable().default(null),
  }),
  z.strictObject({ action: z.literal("delete_session"), id: z.uuid() }),
]);

/** The admin edits the calendar after checking the official page. */
export async function changeExams(input: z.infer<typeof ExamAdminInput>): Promise<boolean> {
  const today = todayInTashkent();
  switch (input.action) {
    case "verified":
      return !(await db().from("exams").update({ verified_at: today, source_changed_at: null }).eq("test", input.test)).error;
    case "add_session": {
      const { action: _, ...row } = input;
      const r = await db().from("exam_sessions").upsert({ ...row, anticipated: !row.registration_deadline }, { onConflict: "test,exam_date" });
      return !r.error && !(await db().from("exams").update({ verified_at: today }).eq("test", input.test)).error;
    }
    case "delete_session":
      return !(await db().from("exam_sessions").delete().eq("id", input.id)).error;
  }
}

/** Admin list of every session ahead, by test. */
export async function allSessions(today = todayInTashkent()): Promise<ExamSession[]> {
  return must(await db().from("exam_sessions").select(SESSION_COLS).gte("exam_date", today).order("test").order("exam_date")) as ExamSession[];
}
