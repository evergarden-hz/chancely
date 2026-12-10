import "server-only";
import { cache } from "react";
import { OPPORTUNITY_FORMATS, OPPORTUNITY_TYPES, SUBJECTS } from "./constants";
import { db, must } from "./db/client";
import { fitsGrade } from "./matching";
import { todayInTashkent } from "./schemas/common";
import type { Opportunity, OpportunityType, PublicOpportunity, Subject } from "./types";

export interface CatalogFilters {
  q?: string;
  type?: OpportunityType;
  subject?: Subject;
  grade?: number;
  country?: string;
  format?: (typeof OPPORTUNITY_FORMATS)[number];
  budget?: "free" | "full";
  deadline?: "month" | "3months";
  sort?: "deadline" | "match";
}

type Params = Record<string, string | string[] | undefined>;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

/** Parse URL search params into safe filters (unknown values are dropped). */
export function parseFilters(sp: Params): CatalogFilters {
  const f: CatalogFilters = {};
  const q = one(sp.q)?.trim().slice(0, 100);
  if (q) f.q = q;
  const type = one(sp.type);
  if (type && (OPPORTUNITY_TYPES as readonly string[]).includes(type)) f.type = type as OpportunityType;
  const subject = one(sp.subject);
  if (subject && (SUBJECTS as readonly string[]).includes(subject)) f.subject = subject as Subject;
  const grade = Number(one(sp.grade));
  if (Number.isInteger(grade) && grade >= 8 && grade <= 12) f.grade = grade;
  const country = one(sp.country);
  if (country && /^[A-Z]{2}$/.test(country)) f.country = country;
  const format = one(sp.format);
  if (format && (OPPORTUNITY_FORMATS as readonly string[]).includes(format)) f.format = format as CatalogFilters["format"];
  const budget = one(sp.budget);
  if (budget === "free" || budget === "full") f.budget = budget;
  const deadline = one(sp.deadline);
  if (deadline === "month" || deadline === "3months") f.deadline = deadline;
  const sort = one(sp.sort);
  if (sort === "deadline" || sort === "match") f.sort = sort;
  return f;
}

function addDays(iso: string, days: number): string {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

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
  if (f.type) q = q.eq("type", f.type);
  if (f.subject) q = q.contains("subjects", [f.subject]);
  if (f.country) q = q.eq("country", f.country);
  if (f.format) q = q.eq("format", f.format);
  if (f.budget === "free") q = q.eq("cost_type", "free");
  if (f.budget === "full") q = q.eq("funding", "full");
  if (f.deadline) {
    const today = todayInTashkent();
    q = q.gte("application_deadline", today).lte("application_deadline", f.deadline === "month" ? endOfMonth(today) : addDays(today, 90));
  }
  if (f.q) {
    // PostgREST filter syntax: strip characters that have a meaning there.
    const s = f.q.replace(/[,()*%\\:"']/g, " ").trim();
    if (s) {
      const p = `*${s}*`;
      q = q.or(
        ["title->>uz", "title->>ru", "title->>en", "short_description->>uz", "short_description->>ru", "short_description->>en", "organizer"]
          .map((c) => `${c}.ilike.${p}`)
          .join(","),
      );
    }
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

/** For the sitemap: slug + last change. */
export async function publicSlugs(): Promise<{ slug: string; updated_at: string }[]> {
  return must(await db().from("opportunities_public").select("slug, updated_at")) as { slug: string; updated_at: string }[];
}

/** Admin: any status. */
export async function getById(id: string): Promise<Opportunity | null> {
  const { data } = await db().from("opportunities").select("*").eq("id", id).maybeSingle();
  return (data as Opportunity | null) ?? null;
}
