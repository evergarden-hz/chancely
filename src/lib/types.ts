import type { Requirements } from "./schemas/requirements";
import type {
  ACHIEVEMENT_TYPES,
  APPLICATION_MODES,
  APPLICATION_OUTCOMES,
  APPLICATION_STATUSES,
  BUDGET_PREFERENCES,
  COST_TYPES,
  DEADLINE_STATES,
  DIGEST_FREQUENCIES,
  ENGLISH_LEVELS,
  FUNDING_TYPES,
  LINK_STATUSES,
  OPPORTUNITY_FORMATS,
  OPPORTUNITY_LEVELS,
  OPPORTUNITY_TYPES,
  PUBLICATION_STATUSES,
  SUBJECTS,
  SUBMISSION_STATUSES,
  USER_GOALS,
  USER_ROLES,
  UZ_REGIONS,
  VERIFICATION_STATUSES,
} from "./constants";
import type { Locale, LocalizedText } from "./schemas/common";

export type { Locale, LocalizedText };
export type OpportunityType = (typeof OPPORTUNITY_TYPES)[number];
export type Subject = (typeof SUBJECTS)[number];
export type DeadlineState = (typeof DEADLINE_STATES)[number];
export type EnglishLevel = (typeof ENGLISH_LEVELS)[number];
export type UserGoal = (typeof USER_GOALS)[number];
export type ApplicationStatus = (typeof APPLICATION_STATUSES)[number];
export type ApplicationOutcome = (typeof APPLICATION_OUTCOMES)[number];
export type AchievementType = (typeof ACHIEVEMENT_TYPES)[number];

/** A row of the `opportunities` table. */
export interface Opportunity {
  id: string;
  slug: string;
  type: OpportunityType;
  title: LocalizedText;
  short_description: LocalizedText;
  description: LocalizedText;
  organizer: string;
  country: string | null;
  city: string | null;
  format: (typeof OPPORTUNITY_FORMATS)[number] | null;
  level: (typeof OPPORTUNITY_LEVELS)[number];
  subjects: Subject[];
  grade_min: number | null;
  grade_max: number | null;
  age_min: number | null;
  age_max: number | null;
  open_to_uzbekistan: boolean;
  cost_type: (typeof COST_TYPES)[number] | null;
  fee_amount: number | null;
  fee_currency: string | null;
  funding: (typeof FUNDING_TYPES)[number] | null;
  language_requirements: LocalizedText | null;
  min_english_level: EnglishLevel | null;
  eligibility_notes: LocalizedText | null;
  application_deadline: string | null;
  deadline_note: LocalizedText | null;
  event_start: string | null;
  event_end: string | null;
  is_recurring: boolean;
  application_mode: (typeof APPLICATION_MODES)[number];
  typical_deadline_month: number | null;
  official_url: string;
  application_url: string | null;
  sources: string[];
  last_verified_at: string | null;
  verification_status: (typeof VERIFICATION_STATUSES)[number];
  requirements: Requirements | null;
  requirements_sources: string[];
  requirements_verified_at: string | null;
  link_status: (typeof LINK_STATUSES)[number];
  link_checked_at: string | null;
  tags: string[];
  status: (typeof PUBLICATION_STATUSES)[number];
  created_at: string;
  updated_at: string;
}

/** A row of the `opportunities_public` view: published + computed deadline state. */
export interface PublicOpportunity extends Opportunity {
  deadline_state: DeadlineState;
  days_left: number | null;
}

export interface AppUser {
  id: string;
  /** Null for users who signed up with Google or email only. */
  telegram_id: number | null;
  telegram_username: string | null;
  /** Supabase Auth account (Google or email + password), if linked. */
  auth_user_id: string | null;
  first_name: string | null;
  email: string | null;
  language: Locale;
  grade: number | null;
  region: (typeof UZ_REGIONS)[number] | null;
  interests: Subject[];
  goals: UserGoal[];
  target_countries: string[];
  budget_preference: (typeof BUDGET_PREFERENCES)[number];
  english_level: EnglishLevel | null;
  notifications_enabled: boolean;
  digest_frequency: (typeof DIGEST_FREQUENCIES)[number];
  role: (typeof USER_ROLES)[number];
  onboarding_completed_at: string | null;
  bot_blocked_at: string | null;
  /** GoChance Pro is active while this is in the future (Telegram Stars). */
  pro_until?: string | null;
  created_at: string;
}

export interface SavedOpportunity {
  id: string;
  user_id: string;
  opportunity_id: string;
  status: ApplicationStatus;
  remind: boolean;
  result: string | null;
  notes: string | null;
  submitted_on: string | null;
  interview_on: string | null;
  results_on: string | null;
  outcome: ApplicationOutcome | null;
  created_at: string;
  updated_at: string;
}

export interface Achievement {
  id: string;
  user_id: string;
  title: string;
  type: AchievementType;
  level: (typeof OPPORTUNITY_LEVELS)[number] | null;
  date: string | null;
  result: string | null;
  description: string | null;
  proof_file_path: string | null;
  proof_file_name: string | null;
  opportunity_id: string | null;
  created_at: string;
}

export interface Submission {
  id: string;
  user_id: string | null;
  title: string;
  url: string;
  type: OpportunityType | null;
  comment: string | null;
  status: (typeof SUBMISSION_STATUSES)[number];
  reviewed_at: string | null;
  review_note: string | null;
  opportunity_id: string | null;
  created_at: string;
}

/** Pick the text in the requested language (falls back to uz, then en). */
export function tr(text: LocalizedText | null | undefined, locale: Locale): string {
  if (!text) return "";
  return text[locale] || text.uz || text.en;
}
