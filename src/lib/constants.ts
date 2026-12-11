/**
 * Single source of truth for enum values on the TypeScript side.
 * Must match the Postgres enums in supabase/migrations/*_schema.sql.
 * `npm run db:check-enums` compares both against a running database.
 */

export const LOCALES = ["uz", "ru", "en"] as const;
export const DEFAULT_LOCALE = "uz" as const;

export const OPPORTUNITY_TYPES = ["olympiad", "contest_grant", "summer_program", "scholarship"] as const;
export const OPPORTUNITY_FORMATS = ["online", "offline", "hybrid"] as const;
export const OPPORTUNITY_LEVELS = ["school", "regional", "national", "international"] as const;
export const COST_TYPES = ["free", "paid"] as const;
export const FUNDING_TYPES = ["full", "partial", "none"] as const;
export const VERIFICATION_STATUSES = ["verified", "needs_check", "outdated"] as const;
export const PUBLICATION_STATUSES = ["draft", "published", "archived"] as const;
export const LINK_STATUSES = ["ok", "broken", "unknown"] as const;
export const APPLICATION_MODES = ["direct", "national_selection", "school_nomination"] as const;
export const DEADLINE_STATES = ["open", "closing_soon", "awaiting_next_cycle", "closed", "no_deadline"] as const;

export const SUBJECTS = [
  "math",
  "physics",
  "chemistry",
  "biology",
  "computer_science",
  "astronomy",
  "geography",
  "history",
  "economics",
  "business",
  "social_sciences",
  "law",
  "languages",
  "literature",
  "art",
  "music",
  "engineering",
  "robotics",
  "environment",
  "medicine",
  "general",
] as const;

export const UZ_REGIONS = [
  "andijan",
  "bukhara",
  "fergana",
  "jizzakh",
  "kashkadarya",
  "khorezm",
  "namangan",
  "navoi",
  "samarkand",
  "surkhandarya",
  "syrdarya",
  "tashkent_region",
  "tashkent_city",
  "karakalpakstan",
] as const;

export const USER_ROLES = ["user", "admin"] as const;
export const USER_GOALS = ["olympiads", "study_abroad", "summer_schools", "grants"] as const;
export const BUDGET_PREFERENCES = ["free_only", "any"] as const;
export const ENGLISH_LEVELS = ["none", "a1", "a2", "b1", "b2", "c1", "c2"] as const;
export const DIGEST_FREQUENCIES = ["weekly", "off"] as const;
export const APPLICATION_STATUSES = ["interested", "preparing", "submitted", "result_received"] as const;
export const ACHIEVEMENT_TYPES = ["olympiad", "contest", "project", "volunteering", "course", "other"] as const;
export const SUBMISSION_STATUSES = ["pending", "approved", "rejected"] as const;
export const NOTIFICATION_STATUSES = ["sent", "failed"] as const;
export const TEST_KINDS = ["ielts", "toefl", "duolingo", "sat", "act", "topik", "jlpt", "hsk", "yos", "dtm", "other"] as const;
export const ESSAY_TAGS = ["about_me", "why_major", "challenge", "goals", "community", "other"] as const;
export const APPLICATION_OUTCOMES = ["accepted", "waitlisted", "rejected"] as const;
export const PLAN_STEP_KINDS = [
  "book_test", "take_test", "ask_recommendation", "follow_recommendation",
  "write_essay", "documents", "final_check", "submit", "custom",
] as const;
export const STORY_OUTCOMES = ["admitted", "won", "participated"] as const;
export const EXAM_SCHEDULES = ["sessions", "on_demand", "annual"] as const;
export const RECOMMENDER_STATUSES = ["planned", "asked", "received"] as const;
/** Documents a programme may ask for (requirements.documents). Not a DB enum: lives inside jsonb. */
export const REQUIRED_DOCUMENTS = ["transcript", "passport", "cv", "motivation_letter", "school_report", "financial_docs", "photo", "portfolio", "other"] as const;
export const DOCUMENT_KINDS = ["transcript", "certificate", "diploma", "recommendation", "translation", "passport", "other"] as const;

/** Postgres enum name -> TS values. Used by scripts/check-enums.ts. */
export const DB_ENUMS: Record<string, readonly string[]> = {
  app_language: LOCALES,
  opportunity_type: OPPORTUNITY_TYPES,
  opportunity_format: OPPORTUNITY_FORMATS,
  opportunity_level: OPPORTUNITY_LEVELS,
  cost_type: COST_TYPES,
  funding_type: FUNDING_TYPES,
  verification_status: VERIFICATION_STATUSES,
  publication_status: PUBLICATION_STATUSES,
  link_status: LINK_STATUSES,
  application_mode: APPLICATION_MODES,
  deadline_state: DEADLINE_STATES,
  subject: SUBJECTS,
  uz_region: UZ_REGIONS,
  user_role: USER_ROLES,
  user_goal: USER_GOALS,
  budget_preference: BUDGET_PREFERENCES,
  english_level: ENGLISH_LEVELS,
  digest_frequency: DIGEST_FREQUENCIES,
  application_status: APPLICATION_STATUSES,
  achievement_type: ACHIEVEMENT_TYPES,
  submission_status: SUBMISSION_STATUSES,
  notification_status: NOTIFICATION_STATUSES,
  test_kind: TEST_KINDS,
  essay_tag: ESSAY_TAGS,
  recommender_status: RECOMMENDER_STATUSES,
  application_outcome: APPLICATION_OUTCOMES,
  document_kind: DOCUMENT_KINDS,
  exam_schedule: EXAM_SCHEDULES,
  story_outcome: STORY_OUTCOMES,
  plan_step_kind: PLAN_STEP_KINDS,
};

/** Days before a deadline when reminders are sent. */
export const REMINDER_DAYS = [30, 14, 7, 3, 1] as const;

/** Records older than this many days lose `verified` status. */
export const VERIFICATION_TTL_DAYS = 90;

/** Portfolio proof uploads. */
export const PROOF_BUCKET = "proofs";
export const PROOF_MAX_BYTES = 5 * 1024 * 1024;
export const PROOF_MIME_TYPES = ["application/pdf", "image/jpeg", "image/png", "image/webp"] as const;

/** Application documents (v2): private bucket, 10 MB per file, 50 MB per student (also enforced in the DB). */
export const DOCS_BUCKET = "applicant-docs";
export const DOC_MAX_BYTES = 10 * 1024 * 1024;
export const DOC_QUOTA_BYTES = 50 * 1024 * 1024;

/** Business timezone: deadlines and "today" are evaluated in Tashkent. */
export const APP_TIMEZONE = "Asia/Tashkent";
