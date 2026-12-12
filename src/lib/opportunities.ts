import "server-only";
import { cache } from "react";
import type { CatalogFilters } from "./catalog-filters";
import { OPPORTUNITY_TYPES } from "./constants";
import { db, must } from "./db/client";
import { fitsGrade } from "./matching";
import { searchOrFilter, searchPlan } from "./search";
import { addDays, todayInTashkent } from "./schemas/common";
import type { Opportunity, OpportunityType, PublicOpportunity, Subject } from "./types";

export { parseFilters, type CatalogFilters } from "./catalog-filters";


function endOfMonth(iso: string): string {
  const d = new Date(`${iso}T00:00:00Z`);
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).toISOString().slice(0, 10);
}

/** Order: open deadlines first (nearest first), then recurring without a date, then the rest. */
export function byDeadline(a: PublicOpportunity, b: PublicOpportunity): number {
  const rank = (o: PublicOpportunity) =>
    o.days_left !== null && o.days_left >= 0 ? 0 : o.deadline_state === "awaiting_next_cycle" ? 1 : 2;
  return (
    rank(a) - rank(b) ||
    (a.days_left ?? 9999) - (b.days_left ?? 9999) ||
    (a.typical_deadline_month ?? 13) - (b.typical_deadline_month ?? 13) ||
    a.slug.localeCompare(b.slug)
  );
}

export async function listPublic(f: CatalogFilters): Promise<PublicOpportunity[]> {
  let q = db().from("opportunities_public").select("*").limit(1000);
  if (f.type?.length) q = q.in("type", f.type);
  if (f.subject?.length) q = q.overlaps("subjects", f.subject);
  if (f.country?.length) q = q.in("country", f.country);
  if (f.format?.length) q = q.in("format", f.format);
  if (f.budget === "free") q = q.eq("cost_type", "free");
  if (f.budget === "full") q = q.eq("funding", "full");
  if (f.deadline) {
    const today = todayInTashkent();
    q = q.gte("application_deadline", today).lte("application_deadline", f.deadline === "month" ? endOfMonth(today) : addDays(today, 90));
  }
  if (f.q) {
    const plan = searchPlan(f.q);
    if (plan) q = q.or(searchOrFilter(plan));
  }
  let rows = must(await q) as PublicOpportunity[];
  if (f.grade) rows = rows.filter((o) => fitsGrade(o, f.grade!));
  return rows.sort(byDeadline);
}

export const getPublicBySlug = cache(async (slug: string): Promise<PublicOpportunity | null> => {
  const { data } = await db().from("opportunities_public").select("*").eq("slug", slug).maybeSingle();
  return (data as PublicOpportunity | null) ?? null;
});

/** Nearest open deadlines, at most `perType` of each type first so one category does not fill the list. */
export async function upcomingDeadlines(limit: number, perType = 2): Promise<PublicOpportunity[]> {
  const rows = must(
    await db()
      .from("opportunities_public")
      .select("*")
      .gte("application_deadline", todayInTashkent())
      .order("application_deadline", { ascending: true })
      .limit(limit * 8),
  ) as PublicOpportunity[];
  const seen = new Map<string, number>();
  const picked = rows.filter((o) => {
    const n = seen.get(o.type) ?? 0;
    seen.set(o.type, n + 1);
    return n < perType;
  });
  const rest = rows.filter((o) => !picked.includes(o));
  return [...picked, ...rest].slice(0, limit).sort((a, b) => a.application_deadline!.localeCompare(b.application_deadline!));
}

export async function countsByType(): Promise<Record<OpportunityType, number>> {
  const rows = must(await db().from("opportunities_public").select("type")) as { type: OpportunityType }[];
  const out = Object.fromEntries(OPPORTUNITY_TYPES.map((t) => [t, 0])) as Record<OpportunityType, number>;
  for (const r of rows) out[r.type]++;
  return out;
}

export async function publicCountries(): Promise<string[]> {
  const rows = must(await db().from("opportunities_public").select("country")) as { country: string | null }[];
  return [...new Set(rows.map((r) => r.country).filter((c): c is string => !!c))].sort();
}

/** Slug + title of every public opportunity (story form picker). */
export async function publicTitles(): Promise<{ slug: string; title: PublicOpportunity["title"] }[]> {
  return must(await db().from("opportunities_public").select("slug, title").order("slug")) as { slug: string; title: PublicOpportunity["title"] }[];
}

/** For the sitemap: slug + last change. */
export async function publicSlugs(): Promise<{ slug: string; updated_at: string }[]> {
  return must(await db().from("opportunities_public").select("slug, updated_at")) as { slug: string; updated_at: string }[];
}

/** Admin: any status. */
export async function getById(id: string): Promise<Opportunity | null> {
  const { data } = await db().from("opportunities").select("*").eq("id", id).maybeSingle();
  return (data as Opportunity | null) ?? null;
}
