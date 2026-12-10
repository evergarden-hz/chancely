import { z } from "zod";
import {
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
  country: countryCode.nullable(),
  city: nonEmpty(100).nullable(),
  format: z.enum(OPPORTUNITY_FORMATS),
  level: z.enum(OPPORTUNITY_LEVELS),
  subjects: z.array(z.enum(SUBJECTS)).max(10),

  grade_min: z.int().min(1).max(12).nullable(),
  grade_max: z.int().min(1).max(12).nullable(),
  age_min: z.int().min(5).max(30).nullable(),
  age_max: z.int().min(5).max(30).nullable(),
  open_to_uzbekistan: z.boolean(),

  cost_type: z.enum(COST_TYPES),
  fee_amount: z.number().nonnegative().nullable(),
  fee_currency: currencyCode.nullable(),
  funding: z.enum(FUNDING_TYPES).nullable(),

  language_requirements: localizedText(500).nullable(),
  min_english_level: z.enum(ENGLISH_LEVELS).nullable(),
  eligibility_notes: localizedText(1000).nullable(),

  application_deadline: isoDate.nullable(),
  deadline_note: localizedText(300).nullable(),
  event_start: isoDate.nullable(),
  event_end: isoDate.nullable(),
  is_recurring: z.boolean(),
  typical_deadline_month: z.int().min(1).max(12).nullable(),

  official_url: httpUrl,
  application_url: httpUrl.nullable(),
  sources: z.array(httpUrl).min(1, "At least one source URL is required"),

  last_verified_at: isoDate.nullable(),
  verification_status: z.enum(VERIFICATION_STATUSES),

  tags: z.array(slug).max(15),
  status: z.enum(PUBLICATION_STATUSES),
});

type Base = z.infer<typeof opportunityBase>;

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
  if (o.application_deadline === null && o.is_recurring) {
    if (o.typical_deadline_month === null)
      issue("typical_deadline_month", "recurring programme without a deadline needs typical_deadline_month");
    if (o.verification_status === "verified")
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

  if (new Set(o.subjects).size !== o.subjects.length) issue("subjects", "duplicate subjects");
  if (new Set(o.sources).size !== o.sources.length) issue("sources", "duplicate sources");
}

export const OpportunityInputSchema = opportunityBase.superRefine(crossFieldRules);
export type OpportunityInput = z.infer<typeof OpportunityInputSchema>;

/** Partial update from the admin panel; cross-field rules are re-checked on the merged record. */
export const OpportunityPatchSchema = opportunityBase.partial();
export type OpportunityPatch = z.infer<typeof OpportunityPatchSchema>;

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
