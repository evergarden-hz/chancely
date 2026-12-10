/**
 * Rule-based matching of opportunities to a student profile.
 * One module for the site, the bot and the Mini App (spec §5). No AI.
 *
 * 1. Hard filters (not eligible -> hidden from recommendations):
 *    - grade (or age estimated from grade) must fit the opportunity's range;
 *    - open to Uzbekistan citizens;
 *    - the deadline has not passed for a one-off programme;
 *    - "free only" budget: the opportunity must be free or fully funded.
 * 2. Score = sum of matched factor weights / sum of weights of the factors that apply.
 * 3. Reasons = up to 3 matched factors with the biggest weight, as i18n keys.
 */
import { ENGLISH_LEVELS } from "./constants";
import type { DeadlineState, EnglishLevel, OpportunityType, Subject, UserGoal } from "./types";

export interface MatchProfile {
  grade: number | null;
  interests: Subject[];
  goals: UserGoal[];
  target_countries: string[];
  budget_preference: "free_only" | "any";
  english_level: EnglishLevel | null;
}

export interface MatchOpportunity {
  type: OpportunityType;
  subjects: Subject[];
  grade_min: number | null;
  grade_max: number | null;
  age_min: number | null;
  age_max: number | null;
  open_to_uzbekistan: boolean;
  country: string | null;
  cost_type: "free" | "paid" | null;
  funding: "full" | "partial" | "none" | null;
  min_english_level: EnglishLevel | null;
  deadline_state: DeadlineState;
  days_left: number | null;
}

export type ReasonKey =
  | "grade"
  | "subject"
  | "goal"
  | "country"
  | "free"
  | "fullFunding"
  | "partialFunding"
  | "english"
  | "deadline";

export interface MatchReason {
  key: ReasonKey;
  /** For "subject": the first matching subject. */
  subject?: Subject;
}

export interface MatchResult {
  eligible: boolean;
  /** 0..100 */
  score: number;
  reasons: MatchReason[];
}

export const WEIGHTS = {
  subject: 30,
  goal: 25,
  budget: 15,
  country: 10,
  english: 10,
  deadline: 10,
} as const;

export const GOAL_TYPES: Record<UserGoal, OpportunityType[]> = {
  olympiads: ["olympiad"],
  study_abroad: ["scholarship"],
  summer_schools: ["summer_program"],
  grants: ["contest_grant"],
};

/** Uzbek schools start at 7: a student in grade g is usually g+6 or g+7 years old. */
export function ageRangeForGrade(grade: number): [number, number] {
  return [grade + 6, grade + 7];
}

/** Does the grade fit? Unknown ranges count as "fits". */
export function fitsGrade(o: Pick<MatchOpportunity, "grade_min" | "grade_max" | "age_min" | "age_max">, grade: number | null): boolean {
  if (grade === null) return true;
  if (o.grade_min !== null || o.grade_max !== null) {
    return (o.grade_min ?? 1) <= grade && grade <= (o.grade_max ?? 12);
  }
  if (o.age_min !== null || o.age_max !== null) {
    const [lo, hi] = ageRangeForGrade(grade);
    return (o.age_min ?? 0) <= hi && lo <= (o.age_max ?? 99);
  }
  return true;
}

export function isFreeOrFullyFunded(o: Pick<MatchOpportunity, "cost_type" | "funding">): boolean {
  return o.cost_type === "free" || o.funding === "full";
}

const level = (l: EnglishLevel) => ENGLISH_LEVELS.indexOf(l);

export function matchOpportunity(o: MatchOpportunity, p: MatchProfile): MatchResult {
  const gradeKnown = p.grade !== null && (o.grade_min !== null || o.grade_max !== null || o.age_min !== null || o.age_max !== null);
  const eligible =
    o.open_to_uzbekistan &&
    fitsGrade(o, p.grade) &&
    o.deadline_state !== "closed" &&
    (p.budget_preference === "any" || isFreeOrFullyFunded(o));

  let max = 0;
  let got = 0;
  const matched: { weight: number; reason: MatchReason }[] = [];
  const add = (weight: number, earned: number, reason: MatchReason | null) => {
    max += weight;
    got += earned;
    if (reason && earned > 0) matched.push({ weight: earned, reason });
  };

  if (p.interests.length) {
    const hit = o.subjects.find((s) => s !== "general" && p.interests.includes(s));
    if (hit) add(WEIGHTS.subject, WEIGHTS.subject, { key: "subject", subject: hit });
    else if (o.subjects.includes("general")) add(WEIGHTS.subject, WEIGHTS.subject / 2, null);
    else add(WEIGHTS.subject, 0, null);
  }

  if (p.goals.length) {
    const hit = p.goals.some((g) => GOAL_TYPES[g].includes(o.type));
    add(WEIGHTS.goal, hit ? WEIGHTS.goal : 0, { key: "goal" });
  }

  if (o.cost_type === "free") add(WEIGHTS.budget, WEIGHTS.budget, { key: "free" });
  else if (o.funding === "full") add(WEIGHTS.budget, WEIGHTS.budget, { key: "fullFunding" });
  else if (o.funding === "partial") add(WEIGHTS.budget, WEIGHTS.budget / 2, { key: "partialFunding" });
  else add(WEIGHTS.budget, 0, null);

  if (p.target_countries.length) {
    const hit = o.country !== null && p.target_countries.includes(o.country);
    add(WEIGHTS.country, hit ? WEIGHTS.country : 0, { key: "country" });
  }

  if (o.min_english_level && o.min_english_level !== "none" && p.english_level) {
    const ok = level(p.english_level) >= level(o.min_english_level);
    add(WEIGHTS.english, ok ? WEIGHTS.english : 0, { key: "english" });
  }

  if (o.days_left !== null && o.days_left >= 0) {
    // 2 weeks to 3 months: enough time to prepare, not so far that it is forgotten.
    const earned = o.days_left >= 14 && o.days_left <= 90 ? WEIGHTS.deadline : WEIGHTS.deadline / 2;
    add(WEIGHTS.deadline, earned, earned === WEIGHTS.deadline ? { key: "deadline" } : null);
  }

  const score = max === 0 ? 0 : Math.round((got / max) * 100);
  const reasons: MatchReason[] = [];
  if (gradeKnown && eligible) reasons.push({ key: "grade" });
  matched.sort((a, b) => b.weight - a.weight);
  for (const m of matched) {
    if (reasons.length >= 3) break;
    reasons.push(m.reason);
  }
  return { eligible, score: eligible ? score : 0, reasons: eligible ? reasons : [] };
}

/** Eligible opportunities sorted by score (desc), then by nearest deadline. */
export function rankOpportunities<T extends MatchOpportunity>(items: T[], p: MatchProfile): (T & { match: MatchResult })[] {
  return items
    .map((o) => ({ ...o, match: matchOpportunity(o, p) }))
    .filter((o) => o.match.eligible)
    .sort((a, b) => b.match.score - a.match.score || (a.days_left ?? 9999) - (b.days_left ?? 9999));
}
