import { z } from "zod";
import {
  ACHIEVEMENT_TYPES,
  APPLICATION_OUTCOMES,
  APPLICATION_STATUSES,
  BUDGET_PREFERENCES,
  DIGEST_FREQUENCIES,
  ENGLISH_LEVELS,
  LOCALES,
  OPPORTUNITY_LEVELS,
  OPPORTUNITY_TYPES,
  PROOF_MAX_BYTES,
  PROOF_MIME_TYPES,
  SUBJECTS,
  USER_GOALS,
  UZ_REGIONS,
} from "../constants";
import { countryCode, httpUrl, isoDate, nonEmpty, todayInTashkent, uuid } from "./common";

const uniqueArray = <T extends z.ZodType>(item: T, max: number) =>
  z
    .array(item)
    .max(max)
    .refine((a) => new Set(a).size === a.length, "duplicate values");

/**
 * Profile fields a user may change (site profile page, bot /settings, Mini App).
 * Deliberately no passport data, phone, address or birth date: the audience is minors.
 * `role`, `telegram_id` and service fields are never accepted from the client.
 */
export const UserProfileUpdateSchema = z
  .strictObject({
    language: z.enum(LOCALES),
    grade: z.int().min(8).max(12).nullable(),
    region: z.enum(UZ_REGIONS).nullable(),
    interests: uniqueArray(z.enum(SUBJECTS), SUBJECTS.length),
    goals: uniqueArray(z.enum(USER_GOALS), USER_GOALS.length),
    target_countries: uniqueArray(countryCode, 50),
    budget_preference: z.enum(BUDGET_PREFERENCES),
    english_level: z.enum(ENGLISH_LEVELS).nullable(),
    notifications_enabled: z.boolean(),
    digest_frequency: z.enum(DIGEST_FREQUENCIES),
    email: z.email().max(254).nullable(),
  })
  .partial();
export type UserProfileUpdate = z.infer<typeof UserProfileUpdateSchema>;

/** What onboarding (bot or site) must collect before recommendations are shown. */
export const OnboardingSchema = z.strictObject({
  language: z.enum(LOCALES),
  grade: z.int().min(8).max(12),
  region: z.enum(UZ_REGIONS),
  interests: uniqueArray(z.enum(SUBJECTS), SUBJECTS.length).min(1),
  goals: uniqueArray(z.enum(USER_GOALS), USER_GOALS.length).min(1),
  target_countries: uniqueArray(countryCode, 50),
  budget_preference: z.enum(BUDGET_PREFERENCES),
  english_level: z.enum(ENGLISH_LEVELS).nullable(),
});
export type Onboarding = z.infer<typeof OnboardingSchema>;

/** Tracker: save / move between columns / record a result. */
export const SavedOpportunityUpsertSchema = z.strictObject({
  opportunity_id: uuid,
  status: z.enum(APPLICATION_STATUSES).optional(),
  remind: z.boolean().optional(),
  result: z.string().trim().max(500).nullable().optional(),
  notes: z.string().trim().max(5000).nullable().optional(),
  submitted_on: isoDate.nullable().optional(),
  interview_on: isoDate.nullable().optional(),
  results_on: isoDate.nullable().optional(),
  outcome: z.enum(APPLICATION_OUTCOMES).nullable().optional(),
});
export type SavedOpportunityUpsert = z.infer<typeof SavedOpportunityUpsertSchema>;

/** Portfolio entry (the file itself is uploaded separately, see ProofUploadSchema). */
export const AchievementInputSchema = z.strictObject({
  title: nonEmpty(200),
  type: z.enum(ACHIEVEMENT_TYPES),
  level: z.enum(OPPORTUNITY_LEVELS).nullable(),
  date: isoDate.refine((d) => d <= todayInTashkent(), "date cannot be in the future").nullable(),
  result: z.string().trim().max(200).nullable(),
  description: z.string().trim().max(2000).nullable(),
  opportunity_id: uuid.nullable(),
});
export type AchievementInput = z.infer<typeof AchievementInputSchema>;

export const ProofUploadSchema = z.strictObject({
  file_name: nonEmpty(200),
  mime_type: z.enum(PROOF_MIME_TYPES),
  size: z.int().positive().max(PROOF_MAX_BYTES, "file is larger than 5 MB"),
});
export type ProofUpload = z.infer<typeof ProofUploadSchema>;

/** "Suggest an opportunity" form. */
export const SubmissionInputSchema = z.strictObject({
  title: nonEmpty(300).min(3),
  url: httpUrl,
  type: z.enum(OPPORTUNITY_TYPES).nullable(),
  comment: z.string().trim().max(2000).nullable(),
});
export type SubmissionInput = z.infer<typeof SubmissionInputSchema>;
