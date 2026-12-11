/**
 * Catalog filters: one model for the website, the Mini App and their APIs.
 * Pure (no server imports), so client components can use it too.
 *
 * Multi-value filters travel in the URL as a comma list (`type=olympiad,scholarship`);
 * repeated params (`type=a&type=b`, what an HTML form with checkboxes sends) are accepted too.
 */
import { OPPORTUNITY_FORMATS, OPPORTUNITY_TYPES, SUBJECTS } from "./constants";
import type { OpportunityType, Subject } from "./types";

export type OpportunityFormat = (typeof OPPORTUNITY_FORMATS)[number];
export const GRADES = [8, 9, 10, 11, 12] as const;
export const BUDGETS = ["free", "full"] as const;
export const DEADLINES = ["month", "3months"] as const;
export const SORTS = ["deadline", "match"] as const;

export interface CatalogFilters {
  q?: string;
  type?: OpportunityType[];
  subject?: Subject[];
  country?: string[];
  format?: OpportunityFormat[];
  grade?: number;
  budget?: (typeof BUDGETS)[number];
  deadline?: (typeof DEADLINES)[number];
  sort?: (typeof SORTS)[number];
}

/** Filters a person picks values for (everything except search text and sort). */
export const MULTI_KEYS = ["type", "subject", "country", "format"] as const;
export const SINGLE_KEYS = ["grade", "budget", "deadline"] as const;
export type MultiKey = (typeof MULTI_KEYS)[number];
export type SingleKey = (typeof SINGLE_KEYS)[number];
export type FilterKey = MultiKey | SingleKey;

type Params = Record<string, string | string[] | undefined>;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
const MAX_VALUES = 20;

function many<T extends string>(v: string | string[] | undefined, ok: (s: string) => boolean): T[] | undefined {
  if (v === undefined) return undefined;
  const raw = (Array.isArray(v) ? v : [v]).flatMap((s) => s.split(","));
  const out = [...new Set(raw.map((s) => s.trim()).filter((s) => s && ok(s)))].slice(0, MAX_VALUES) as T[];
  return out.length ? out : undefined;
}

const isType = (s: string) => (OPPORTUNITY_TYPES as readonly string[]).includes(s);
const isSubject = (s: string) => (SUBJECTS as readonly string[]).includes(s);
const isFormat = (s: string) => (OPPORTUNITY_FORMATS as readonly string[]).includes(s);
const isCountry = (s: string) => /^[A-Z]{2}$/.test(s);

/** Parse URL search params into safe filters (unknown values are dropped). */
export function parseFilters(sp: Params): CatalogFilters {
  const f: CatalogFilters = {};
  const q = one(sp.q)?.trim().slice(0, 100);
  if (q) f.q = q;
  const type = many<OpportunityType>(sp.type, isType);
  if (type) f.type = type;
  const subject = many<Subject>(sp.subject, isSubject);
  if (subject) f.subject = subject;
  const country = many<string>(sp.country, isCountry);
  if (country) f.country = country;
  const format = many<OpportunityFormat>(sp.format, isFormat);
  if (format) f.format = format;
  const grade = Number(one(sp.grade));
  if ((GRADES as readonly number[]).includes(grade)) f.grade = grade;
  const budget = one(sp.budget);
  if ((BUDGETS as readonly string[]).includes(budget ?? "")) f.budget = budget as CatalogFilters["budget"];
  const deadline = one(sp.deadline);
  if ((DEADLINES as readonly string[]).includes(deadline ?? "")) f.deadline = deadline as CatalogFilters["deadline"];
  const sort = one(sp.sort);
  if ((SORTS as readonly string[]).includes(sort ?? "")) f.sort = sort as CatalogFilters["sort"];
  return f;
}

/** Filters → URLSearchParams, in a stable order (so it can be used as a cache key). */
export function filtersToParams(f: CatalogFilters): URLSearchParams {
  const p = new URLSearchParams();
  if (f.q?.trim()) p.set("q", f.q.trim());
  for (const k of MULTI_KEYS) if (f[k]?.length) p.set(k, f[k]!.join(","));
  for (const k of SINGLE_KEYS) if (f[k] !== undefined) p.set(k, String(f[k]));
  if (f.sort) p.set("sort", f.sort);
  return p;
}

/** One picked value, as shown on an "active filter" chip. */
export interface ActiveValue {
  key: FilterKey;
  value: string;
}

/** Every picked value, in filter order: what the chips row shows. */
export function activeValues(f: CatalogFilters): ActiveValue[] {
  const out: ActiveValue[] = [];
  for (const k of MULTI_KEYS) for (const v of f[k] ?? []) out.push({ key: k, value: v });
  for (const k of SINGLE_KEYS) if (f[k] !== undefined) out.push({ key: k, value: String(f[k]) });
  return out;
}

/** Number shown on the "Filters · N" button. */
export const activeCount = (f: CatalogFilters) => activeValues(f).length;

/** Add the value if absent, remove it if present (multi), or set / clear it (single). */
export function toggleValue(f: CatalogFilters, key: FilterKey, value: string): CatalogFilters {
  const next: CatalogFilters = { ...f };
  if ((MULTI_KEYS as readonly string[]).includes(key)) {
    const k = key as MultiKey;
    const cur = (f[k] ?? []) as string[];
    const vals = cur.includes(value) ? cur.filter((v) => v !== value) : [...cur, value];
    if (vals.length) (next as Record<string, unknown>)[k] = vals;
    else delete next[k];
    return next;
  }
  const k = key as SingleKey;
  if (String(f[k] ?? "") === value) delete next[k];
  else (next as Record<string, unknown>)[k] = k === "grade" ? Number(value) : value;
  return next;
}

/** Drop one picked value (a chip's ×). */
export function removeValue(f: CatalogFilters, key: FilterKey, value: string): CatalogFilters {
  const has = (MULTI_KEYS as readonly string[]).includes(key)
    ? ((f[key as MultiKey] ?? []) as string[]).includes(value)
    : String(f[key as SingleKey] ?? "") === value;
  return has ? toggleValue(f, key, value) : f;
}

/** Clear every filter but keep the search text and sort. */
export function clearFilters(f: CatalogFilters): CatalogFilters {
  const next: CatalogFilters = {};
  if (f.q) next.q = f.q;
  if (f.sort) next.sort = f.sort;
  return next;
}
