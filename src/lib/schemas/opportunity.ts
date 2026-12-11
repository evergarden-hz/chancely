import { z } from "zod";
import {
  APPLICATION_MODES,
  COST_TYPES,
  ENGLISH_LEVELS,
  FUNDING_TYPES,
  OPPORTUNITY_FORMATS,
  OPPORTUNITY_LEVELS,
  OPPORTUNITY_TYPES,
  PUBLICATION_STATUSES,
  SUBJECTS,
  VERIFICATION_STATUSES,
} from "../constants";
import {
  countryCode,
  currencyCode,
  httpUrl,
  isoDate,
  localizedText,
  nonEmpty,
  slug,
  todayInTashkent,
} from "./common";
import { RequirementsSchema } from "./requirements";

/**
 * Editable fields of an opportunity: what seed files and the admin form contain.
 * Server-managed fields (id, link health, search, timestamps) are not here.
 * Every cross-field rule of the DB is repeated here so bad data fails before it
 * reaches Postgres, with a readable message.
 */
const opportunityBase = z.strictObject({
  slug,
  type: z.enum(OPPORTUNITY_TYPES),

  title: localizedText(200),
  short_description: localizedText(300),
  description: localizedText(1500),

  organizer: nonEmpty(200).min(2),
  country: countryCode.nullable().default(null),
  city: nonEmpty(100).nullable().default(null),
  format: z.enum(OPPORTUNITY_FORMATS).nullable().default(null),
  level: z.enum(OPPORTUNITY_LEVELS),
  subjects: z.array(z.enum(SUBJECTS)).max(10).default([]),

  grade_min: z.int().min(1).max(12).nullable().default(null),
  grade_max: z.int().min(1).max(12).nullable().default(null),
  age_min: z.int().min(5).max(30).nullable().default(null),
  age_max: z.int().min(5).max(30).nullable().default(null),
  open_to_uzbekistan: z.boolean(),

  cost_type: z.enum(COST_TYPES).nullable().default(null),
  fee_amount: z.number().nonnegative().nullable().default(null),
  fee_currency: currencyCode.nullable().default(null),
  funding: z.enum(FUNDING_TYPES).nullable().default(null),

  language_requirements: localizedText(500).nullable().default(null),
  min_english_level: z.enum(ENGLISH_LEVELS).nullable().default(null),
  eligibility_notes: localizedText(1000).nullable().default(null),

  application_deadline: isoDate.nullable().default(null),
  deadline_note: localizedText(300).nullable().default(null),
  event_start: isoDate.nullable().default(null),
  event_end: isoDate.nullable().default(null),
  is_recurring: z.boolean(),
  application_mode: z.enum(APPLICATION_MODES).default("direct"),
  typical_deadline_month: z.int().min(1).max(12).nullable().default(null),

  official_url: httpUrl,
  application_url: httpUrl.nullable().default(null),
  sources: z.array(httpUrl).min(1, "At least one source URL is required"),

  last_verified_at: isoDate.nullable().default(null),
  verification_status: z.enum(VERIFICATION_STATUSES),

  requirements: RequirementsSchema.nullable().default(null),
  requirements_sources: z.array(httpUrl).max(10).default([]),
  requirements_verified_at: isoDate.nullable().default(null),

  tags: z.array(slug).max(15).default([]),
  status: z.enum(PUBLICATION_STATUSES),
});

type Base = z.output<typeof opportunityBase>;

function crossFieldRules(o: Base, ctx: z.RefinementCtx) {
  const issue = (path: string, message: string) => ctx.addIssue({ code: "custom", path: [path], message });

  if (o.grade_min !== null && o.grade_max !== null && o.grade_min > o.grade_max)
    issue("grade_max", "grade_max must be >= grade_min");
  if (o.age_min !== null && o.age_max !== null && o.age_min > o.age_max)
    issue("age_max", "age_max must be >= age_min");
  if (o.event_start && o.event_end && o.event_start > o.event_end)
    issue("event_end", "event_end must be on or after event_start");

  if (o.cost_type === "free" && (o.fee_amount ?? 0) !== 0) issue("fee_amount", "free opportunities have no fee");
  if (o.cost_type === "paid" && o.fee_amount !== null && o.fee_currency === null)
    issue("fee_currency", "fee_currency is required when fee_amount is set");

  // Spec rule 3: recurring programme without an exact date -> typical month + needs_check.
  // (For national-team olympiads there is no personal deadline, so no month is required.)
  if (o.application_deadline === null && o.is_recurring) {
    // Rolling admission (tag "rolling"): open until places fill, no closing month to store.
    const rolling = o.tags.includes("rolling");
    if (o.typical_deadline_month === null && o.application_mode === "direct" && !rolling)
      issue("typical_deadline_month", "recurring programme without a deadline needs typical_deadline_month");
    // Without a personal deadline a record can still be "verified" when nobody applies
    // directly (national team / school entry) and the dates of the next edition are confirmed.
    const datesConfirmed = o.application_mode !== "direct" && o.event_start !== null;
    if (o.verification_status === "verified" && !datesConfirmed)
      issue("verification_status", "no current deadline -> verification_status must be needs_check");
  }

  if (o.last_verified_at && o.last_verified_at > todayInTashkent())
    issue("last_verified_at", "last_verified_at cannot be in the future");
  if (o.verification_status === "verified" && !o.last_verified_at)
    issue("last_verified_at", "verified records need last_verified_at");
  if (o.status === "published" && !o.last_verified_at)
    issue("last_verified_at", "published records need last_verified_at");

  // Spec rule 4: only programmes Uzbek students can actually join.
  if (o.status === "published" && !o.open_to_uzbekistan)
    issue("open_to_uzbekistan", "records closed to Uzbekistan citizens must not be published");

  if (o.requirements && (!o.requirements_sources.length || !o.requirements_verified_at))
    issue("requirements_sources", "requirements need requirements_sources and requirements_verified_at");
  if (o.requirements_verified_at && o.requirements_verified_at > todayInTashkent())
    issue("requirements_verified_at", "requirements_verified_at cannot be in the future");

  if (new Set(o.subjects).size !== o.subjects.length) issue("subjects", "duplicate subjects");
  if (new Set(o.sources).size !== o.sources.length) issue("sources", "duplicate sources");
}

export const OpportunityInputSchema = opportunityBase.superRefine(crossFieldRules);
export type OpportunityInput = z.output<typeof OpportunityInputSchema>;
/** What a seed file / form may contain: nullable fields can be omitted. */
export type OpportunityInputRaw = z.input<typeof OpportunityInputSchema>;

/**
 * Partial update from the admin panel. Only the key set is checked here
 * (`.partial()` would fill omitted fields with their null defaults and wipe data);
 * values are validated by mergeAndValidate on the merged record.
 */
const OPPORTUNITY_KEYS = new Set(Object.keys(opportunityBase.shape));
export const OpportunityPatchSchema = z
  .record(z.string(), z.unknown())
  .refine((o) => Object.keys(o).every((k) => OPPORTUNITY_KEYS.has(k)), "unknown field");
export type OpportunityPatch = Partial<OpportunityInputRaw>;

export function mergeAndValidate(current: OpportunityInput, patch: OpportunityPatch) {
  return OpportunityInputSchema.safeParse({ ...current, ...patch });
}

/** A seed file: an array of records, slugs unique inside the file. */
export const SeedFileSchema = z.array(OpportunityInputSchema).superRefine((items, ctx) => {
  const seen = new Map<string, number>();
  items.forEach((item, i) => {
    const prev = seen.get(item.slug);
    if (prev !== undefined)
      ctx.addIssue({ code: "custom", path: [i, "slug"], message: `duplicate slug (also at index ${prev})` });
    else seen.set(item.slug, i);
  });
});

/** Catalogue filters (query string of /catalog, bot /search, Mini App). */
export const OpportunityFiltersSchema = z.object({
  q: z.string().trim().max(100).optional(),
  type: z.array(z.enum(OPPORTUNITY_TYPES)).optional(),
  subject: z.array(z.enum(SUBJECTS)).optional(),
  grade: z.coerce.number().int().min(1).max(12).optional(),
  country: countryCode.optional(),
  format: z.array(z.enum(OPPORTUNITY_FORMATS)).optional(),
  free_or_funded: z.coerce.boolean().optional(),
  deadline_within: z.enum(["month", "3months"]).optional(),
  sort: z.enum(["deadline", "match"]).default("deadline"),
  page: z.coerce.number().int().min(1).max(1000).default(1),
});
export type OpportunityFilters = z.infer<typeof OpportunityFiltersSchema>;
