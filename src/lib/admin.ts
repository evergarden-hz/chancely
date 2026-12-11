import "server-only";
import { db, must } from "./db/client";
import { OpportunityInputSchema, type OpportunityInput } from "./schemas";
import { todayInTashkent } from "./schemas/common";
import type { Opportunity, Submission } from "./types";

export const EDITABLE_KEYS = Object.keys(OpportunityInputSchema.shape) as (keyof OpportunityInput)[];

/** The editable part of a DB row (what the JSON editor shows). */
export function editable(o: Opportunity): Record<string, unknown> {
  return Object.fromEntries(EDITABLE_KEYS.map((k) => [k, (o as unknown as Record<string, unknown>)[k] ?? null]));
}

export type QueueReason = "needs_check" | "outdated" | "broken_link" | "stale" | "past_deadline";

/** Records an admin should look at, with the reasons. */
export async function needsCheckQueue(): Promise<(Opportunity & { reasons: QueueReason[] })[]> {
  const rows = must(await db().from("opportunities").select("*").neq("status", "archived").order("updated_at", { ascending: true })) as Opportunity[];
  const today = todayInTashkent();
  const staleBefore = new Date(Date.parse(`${today}T00:00:00Z`) - 90 * 86_400_000).toISOString().slice(0, 10);
  return rows
    .map((o) => {
      const reasons: QueueReason[] = [];
      if (o.verification_status === "needs_check") reasons.push("needs_check");
      if (o.verification_status === "outdated") reasons.push("outdated");
      if (o.link_status === "broken") reasons.push("broken_link");
      if (o.last_verified_at && o.last_verified_at < staleBefore) reasons.push("stale");
      if (o.application_deadline && o.application_deadline < today && o.is_recurring) reasons.push("past_deadline");
      return { ...o, reasons };
    })
    .filter((o) => o.reasons.length > 0);
}

export async function allOpportunities(q?: string): Promise<Opportunity[]> {
  let query = db().from("opportunities").select("*").order("updated_at", { ascending: false }).limit(500);
  if (q) {
    const s = q.replace(/[,()*%\\:"']/g, " ").trim();
    if (s) query = query.or(`slug.ilike.*${s}*,title->>en.ilike.*${s}*,title->>ru.ilike.*${s}*,title->>uz.ilike.*${s}*,organizer.ilike.*${s}*`);
  }
  return must(await query) as Opportunity[];
}

export async function pendingSubmissions(): Promise<Submission[]> {
  return must(await db().from("submissions").select("*").eq("status", "pending").order("created_at", { ascending: true }).limit(200)) as Submission[];
}

export async function adminStats() {
  const [opps, users, subs] = await Promise.all([
    db().from("opportunities").select("status", { count: "exact", head: false }),
    db().from("users").select("id", { count: "exact", head: true }),
    db().from("submissions").select("id", { count: "exact", head: true }).eq("status", "pending"),
  ]);
  const rows = (opps.data ?? []) as { status: string }[];
  return {
    published: rows.filter((r) => r.status === "published").length,
    draft: rows.filter((r) => r.status === "draft").length,
    archived: rows.filter((r) => r.status === "archived").length,
    users: users.count ?? 0,
    pendingSubmissions: subs.count ?? 0,
  };
}

/** Template for a new record in the JSON editor. */
export function newTemplate(): Record<string, unknown> {
  return {
    slug: "new-opportunity",
    type: "olympiad",
    title: { uz: "", ru: "", en: "" },
    short_description: { uz: "", ru: "", en: "" },
    description: { uz: "", ru: "", en: "" },
    organizer: "",
    country: null,
    city: null,
    format: "online",
    level: "international",
    subjects: [],
    grade_min: 9,
    grade_max: 11,
    age_min: null,
    age_max: null,
    open_to_uzbekistan: true,
    cost_type: "free",
    fee_amount: null,
    fee_currency: null,
    funding: null,
    language_requirements: null,
    min_english_level: null,
    eligibility_notes: null,
    application_deadline: null,
    deadline_note: null,
    event_start: null,
    event_end: null,
    is_recurring: true,
    application_mode: "direct",
    typical_deadline_month: null,
    official_url: "https://",
    application_url: null,
    sources: ["https://"],
    last_verified_at: todayInTashkent(),
    verification_status: "needs_check",
    tags: [],
    status: "draft",
  };
}
