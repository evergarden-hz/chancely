import "server-only";
import { applicantDataOf } from "./applicant";
import { db, must } from "./db/client";
import { formatDate } from "./format";
import { buildPlan, diffPlan, weekBucket, type PlanStep } from "./plan";
import { checkRequirements } from "./prepare";
import { prepInputOf, testName } from "./prepare-view";
import { achievementsOf } from "./portfolio";
import { z } from "zod";
import { addDays, isoDate, nonEmpty, todayInTashkent } from "./schemas/common";
import { trackerItems, type TrackerItem } from "./tracker";
import { translator } from "./translator";
import { FREE_PLAN_LIMIT } from "./pro";
import { isProUser } from "./pro-store";
import { telegramBotLink } from "./site";
import { tr, type Locale } from "./types";

/** Applications that get a plan: still being prepared, with an exact deadline not yet passed. */
function planned(items: TrackerItem[], today: string) {
  return items.filter(
    (i) => (i.status === "interested" || i.status === "preparing") && i.opportunity?.application_deadline && i.opportunity.application_deadline >= today,
  );
}

const STEP_COLS = "id, saved_id, kind, ref, title, params, due_on, due_edited, done_at";

/** Regenerate the auto steps of every active application from requirements + "Data for applications". */
export async function syncPlanFor(userId: string, today = todayInTashkent()): Promise<void> {
  const { active } = await activeFor(userId, today);
  if (!active.length) return;
  const [data, achievements, stored] = await Promise.all([
    applicantDataOf(userId),
    achievementsOf(userId),
    db().from("plan_steps").select(STEP_COLS).eq("user_id", userId).in("saved_id", active.map((a) => a.id)),
  ]);
  const input = prepInputOf(data, achievements.length);
  const steps = must(stored) as PlanStep[];
  const inserts: Record<string, unknown>[] = [];
  const updates: PromiseLike<unknown>[] = [];
  const done: string[] = [];
  for (const a of active) {
    const o = a.opportunity!;
    const items = o.requirements ? checkRequirements(o.requirements, input, o.application_deadline, today).items : [];
    const diff = diffPlan(steps.filter((s) => s.saved_id === a.id), buildPlan(items, o.application_deadline!), today);
    inserts.push(...diff.insert.map((d) => ({ user_id: userId, saved_id: a.id, kind: d.kind, ref: d.ref, params: d.params, due_on: d.due_on })));
    for (const m of diff.move) updates.push(db().from("plan_steps").update({ due_on: m.due_on, params: m.params }).eq("id", m.id).eq("user_id", userId));
    done.push(...diff.autoDone);
  }
  // Concurrent page loads may race on the same (saved_id, ref): the unique key makes the second insert a no-op.
  if (inserts.length) await db().from("plan_steps").upsert(inserts, { onConflict: "saved_id,ref", ignoreDuplicates: true });
  if (done.length) updates.push(db().from("plan_steps").update({ done_at: new Date().toISOString() }).in("id", done).eq("user_id", userId));
  await Promise.all(updates);
}

export interface PlanRow {
  id: string;
  savedId: string;
  title: string;
  custom: boolean;
  due: string;
  dueText: string;
  bucket: ReturnType<typeof weekBucket>;
  done: boolean;
  opportunity: { title: string; slug: string; deadline: string };
}

export function stepTitle(s: Pick<PlanStep, "kind" | "title" | "params">, req: TrackerItem["opportunity"], locale: Locale): string {
  const t = translator(locale);
  const p = s.params as Record<string, unknown>;
  switch (s.kind) {
    case "custom":
      return s.title ?? "";
    case "book_test":
    case "take_test": {
      const names = [p.test, ...((p.alt as string[] | undefined) ?? [])].map((x) => testName(t, String(x))).join(" / ");
      return `${t(`plan.${s.kind}`, { test: names })}${p.min != null ? ` (${t("plan.min", { min: Number(p.min) })})` : ""}`;
    }
    case "ask_recommendation":
      return t("plan.ask_recommendation", { n: Number(p.n ?? 1) });
    case "write_essay": {
      const i = Number(p.i ?? 0);
      const prompt = req?.requirements?.essays[i]?.prompt;
      const text = prompt ? tr(prompt, locale) : "";
      return `${t("plan.write_essay", { n: i + 1 })}${text ? `: ${text.length > 90 ? `${text.slice(0, 88)}…` : text}` : ""}`;
    }
    case "documents":
      return t("plan.documents", { list: ((p.docs as string[] | undefined) ?? []).map((d) => t(`reqDoc.${d}`)).join(", ") });
    default:
      return t(`plan.${s.kind}`);
  }
}

/**
 * Applications in the plan. Free users get the FREE_PLAN_LIMIT nearest deadlines; `hidden`
 * counts the rest (they stay in the tracker, they just get no plan until Pro).
 */
async function activeFor(userId: string, today: string) {
  const [items, pro] = await Promise.all([trackerItems(userId), isProUser(userId)]);
  const all = planned(items, today).sort((a, b) => a.opportunity!.application_deadline!.localeCompare(b.opportunity!.application_deadline!));
  const active = pro ? all : all.slice(0, FREE_PLAN_LIMIT);
  return { active, hidden: all.length - active.length };
}

/** "My plan": open steps of active applications, plus what was ticked in the last 7 days. */
export async function planFor(userId: string, locale: Locale, today = todayInTashkent()) {
  await syncPlanFor(userId, today);
  const { active, hidden } = await activeFor(userId, today);
  if (!active.length) return { rows: [] as PlanRow[], applications: [] as { id: string; title: string }[], hidden, proUrl: null as string | null };
  const steps = must(await db().from("plan_steps").select(STEP_COLS).eq("user_id", userId).in("saved_id", active.map((a) => a.id)).order("due_on")) as PlanStep[];
  const bySaved = new Map(active.map((a) => [a.id, a]));
  const since = `${addDays(today, -7)}T00:00:00Z`;
  const rows: PlanRow[] = steps
    .filter((s) => !s.done_at || s.done_at >= since)
    .map((s) => {
      const a = bySaved.get(s.saved_id)!;
      const o = a.opportunity!;
      return {
        id: s.id,
        savedId: s.saved_id,
        title: stepTitle(s, o, locale),
        custom: s.kind === "custom",
        due: s.due_on,
        dueText: formatDate(s.due_on, locale, { year: undefined }),
        bucket: weekBucket(s.due_on, today),
        done: !!s.done_at,
        opportunity: { title: tr(o.title, locale), slug: o.slug, deadline: formatDate(o.application_deadline, locale) },
      };
    });
  return { rows, applications: active.map((a) => ({ id: a.id, title: tr(a.opportunity!.title, locale) })), hidden, proUrl: hidden ? telegramBotLink("pro") : null };
}
export type PlanView = Awaited<ReturnType<typeof planFor>>;

/** Step progress per saved item (done, total), for the tracker cards. */
export async function planProgressOf(userId: string): Promise<Map<string, [number, number]>> {
  const rows = must(await db().from("plan_steps").select("saved_id, done_at").eq("user_id", userId)) as { saved_id: string; done_at: string | null }[];
  const m = new Map<string, [number, number]>();
  for (const r of rows) {
    const p = m.get(r.saved_id) ?? [0, 0];
    p[1]++;
    if (r.done_at) p[0]++;
    m.set(r.saved_id, p);
  }
  return m;
}

// ---- changes from the student (site actions and the Mini App API) ----

export const StepInput = z.discriminatedUnion("action", [
  z.strictObject({ action: z.literal("done"), id: z.uuid(), done: z.boolean() }),
  z.strictObject({ action: z.literal("move"), id: z.uuid(), due_on: isoDate }),
  z.strictObject({ action: z.literal("add"), saved_id: z.uuid(), title: nonEmpty(200), due_on: isoDate }),
  z.strictObject({ action: z.literal("delete"), id: z.uuid() }),
]);

export async function changeStep(userId: string, input: z.infer<typeof StepInput>): Promise<boolean> {
  const own = () => db().from("plan_steps");
  switch (input.action) {
    case "done":
      return !(await own().update({ done_at: input.done ? new Date().toISOString() : null }).eq("id", input.id).eq("user_id", userId)).error;
    case "move":
      return !(await own().update({ due_on: input.due_on, due_edited: true }).eq("id", input.id).eq("user_id", userId)).error;
    case "delete":
      // Only own steps; auto steps come back on the next sync, so they are ticked instead.
      return !(await own().delete().eq("id", input.id).eq("user_id", userId).eq("kind", "custom")).error;
    case "add": {
      const { data } = await db().from("saved_opportunities").select("id").eq("id", input.saved_id).eq("user_id", userId).maybeSingle();
      if (!data) return false;
      return !(await own().insert({ user_id: userId, saved_id: input.saved_id, kind: "custom", title: input.title, due_on: input.due_on, due_edited: true })).error;
    }
  }
}
