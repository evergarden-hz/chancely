import "server-only";
import { db, must } from "./db/client";
import { formatDate, monthName } from "./format";
import { testName } from "./prepare-view";
import { todayInTashkent } from "./schemas/common";
import { currentTermIndex, remainingSteps, TERMS, TrajectorySchema, type Term, type TrajectoryInput, type TrajectoryStep } from "./trajectories";
import { translator } from "./translator";
import { tr, type Locale, type PublicOpportunity } from "./types";

type Row = TrajectoryInput & { id: string };

export interface StepRow {
  kind: "opp" | "exam" | "note";
  title: string;
  /** Deadline text, or the opportunity's usual month. */
  detail: string | null;
  href: string | null;
  saved: boolean;
}

async function published(): Promise<Row[]> {
  return must(await db().from("trajectories").select("id, slug, sort, title, summary, steps, varies_by_year, status").eq("status", "published").order("sort")) as Row[];
}

async function oppsBySlug(steps: TrajectoryStep[]) {
  const slugs = [...new Set(steps.flatMap((s) => ("opp" in s ? [s.opp] : [])))];
  if (!slugs.length) return new Map<string, PublicOpportunity>();
  const rows = must(await db().from("opportunities_public").select("*").in("slug", slugs)) as PublicOpportunity[];
  return new Map(rows.map((o) => [o.slug, o]));
}

export async function trajectoryList(locale: Locale, userId: string | null) {
  const [rows, mine] = await Promise.all([published(), userId ? db().from("trajectory_enrollments").select("trajectory_id").eq("user_id", userId) : null]);
  const enrolled = new Set(mine ? (must(mine) as { trajectory_id: string }[]).map((m) => m.trajectory_id) : []);
  return rows.map((t) => ({ slug: t.slug, title: tr(t.title, locale), summary: tr(t.summary, locale), steps: t.steps.length, enrolled: enrolled.has(t.id) }));
}

/** One trajectory by half-year, with each step resolved to a live record (unpublished ones drop out). */
export async function trajectoryFor(slug: string, locale: Locale, user: { id: string; grade: number | null } | null, today = todayInTashkent()) {
  const row = (await published()).find((t) => t.slug === slug);
  if (!row) return null;
  const t = translator(locale);
  const [opps, saved, enrolled] = await Promise.all([
    oppsBySlug(row.steps),
    user ? db().from("saved_opportunities").select("opportunity_id").eq("user_id", user.id) : null,
    user ? db().from("trajectory_enrollments").select("trajectory_id").eq("user_id", user.id).eq("trajectory_id", row.id).maybeSingle() : null,
  ]);
  const savedIds = new Set(saved ? (must(saved) as { opportunity_id: string }[]).map((s) => s.opportunity_id) : []);
  const now = currentTermIndex(user?.grade ?? null, today);
  const terms = TERMS.map((term, i) => ({
    term,
    past: i < now,
    current: i === now,
    steps: row.steps
      .filter((s) => s.term === term)
      .flatMap((s): StepRow[] => {
        if ("note" in s) return [{ kind: "note", title: tr(s.note, locale), detail: null, href: null, saved: false }];
        if ("exam" in s) return [{ kind: "exam", title: t("trajectories.examStep", { test: testName(t, s.exam) }), detail: null, href: `/exams#${s.exam}`, saved: false }];
        const o = opps.get(s.opp);
        if (!o) return [];
        const detail = o.application_deadline
          ? t("trajectories.deadline", { date: formatDate(o.application_deadline, locale) })
          : o.typical_deadline_month
            ? t("trajectories.usually", { month: monthName(o.typical_deadline_month, locale, "inText") })
            : null;
        return [{ kind: "opp", title: tr(o.title, locale), detail, href: `/opportunities/${o.slug}`, saved: savedIds.has(o.id) }];
      }),
  })).filter((x) => x.steps.length);
  return {
    id: row.id,
    slug: row.slug,
    title: tr(row.title, locale),
    summary: tr(row.summary, locale),
    variesByYear: row.varies_by_year,
    enrolled: !!(enrolled && must(enrolled)),
    finished: now >= TERMS.length,
    terms,
  };
}
export type TrajectoryView = NonNullable<Awaited<ReturnType<typeof trajectoryFor>>>;

/**
 * "Add to my plan": saves this school year's opportunities still ahead to the tracker with
 * reminders on (the plan builds their steps), and puts the exams into the exam plan.
 * Leaving keeps what was saved: the student may still want it.
 */
export async function setEnrollment(userId: string, grade: number | null, slug: string, on: boolean, today = todayInTashkent()): Promise<boolean> {
  const row = (await published()).find((t) => t.slug === slug);
  if (!row) return false;
  if (!on) return !(await db().from("trajectory_enrollments").delete().eq("user_id", userId).eq("trajectory_id", row.id)).error;
  const now = currentTermIndex(grade, today);
  const ahead = remainingSteps(row.steps, now);
  // Records carry this season's deadlines, so only this school year's programmes go to the tracker;
  // next year's stay on the trajectory page until their new cycle is published.
  const yearEnd = now < 2 ? 2 : TERMS.length;
  const opps = await oppsBySlug(ahead.filter((s) => TERMS.indexOf(s.term) < yearEnd));
  const saved = [...opps.values()].map((o) => ({ user_id: userId, opportunity_id: o.id, remind: true }));
  const exams = [...new Set(ahead.flatMap((s) => ("exam" in s ? [s.exam] : [])))].map((test) => ({ user_id: userId, test }));
  const results = await Promise.all([
    db().from("trajectory_enrollments").upsert({ user_id: userId, trajectory_id: row.id }, { onConflict: "user_id,trajectory_id", ignoreDuplicates: true }),
    saved.length ? db().from("saved_opportunities").upsert(saved, { onConflict: "user_id,opportunity_id", ignoreDuplicates: true }) : null,
    exams.length ? db().from("exam_plans").upsert(exams, { onConflict: "user_id,test", ignoreDuplicates: true }) : null,
  ]);
  return results.every((r) => !r?.error);
}

// ---- admin ----

export async function allTrajectories(): Promise<Row[]> {
  return must(await db().from("trajectories").select("id, slug, sort, title, summary, steps, varies_by_year, status").order("sort")) as Row[];
}

/** Admin saves a trajectory as JSON; returns an error text or null. */
export async function saveTrajectory(json: string): Promise<string | null> {
  let raw: unknown;
  try {
    raw = JSON.parse(json);
  } catch {
    return "JSON не читается";
  }
  const parsed = TrajectorySchema.safeParse(raw);
  if (!parsed.success) return parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ").slice(0, 500);
  const { error } = await db().from("trajectories").upsert(parsed.data, { onConflict: "slug" });
  return error?.message ?? null;
}

export type { Term };
