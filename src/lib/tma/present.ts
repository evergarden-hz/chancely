import "server-only";
import { deadlineSummary, type DeadlineSummary } from "../deadline";
import { countryName, formatDate } from "../format";
import type { MatchResult } from "../matching";
import { opportunityFacts } from "../opportunity-facts";
import { isPro } from "../pro";
import { siteUrl, telegramBotLink } from "../site";
import { MESSAGES, translator, type T } from "../translator";
import { tr, type Achievement, type AppUser, type Locale, type PublicOpportunity, type SavedOpportunity } from "../types";

/**
 * What the Mini App receives: already localized, only the fields a screen shows
 * (the full rows carry all three languages and would make the catalog several times heavier).
 */

export interface TmaSaved {
  status: string;
  remind: boolean;
  result: string | null;
  notes: string | null;
  // Only "My applications" sends these.
  submitted_on?: string | null;
  interview_on?: string | null;
  results_on?: string | null;
  outcome?: string | null;
}

export function savedView(s: SavedOpportunity): TmaSaved {
  const { status, remind, result, notes, submitted_on, interview_on, results_on, outcome } = s;
  return { status, remind, result, notes, submitted_on, interview_on, results_on, outcome };
}

export interface TmaCard {
  id: string;
  slug: string;
  type: string;
  title: string;
  short: string;
  place: string;
  deadline: DeadlineSummary;
  state: string;
  match: { score: number } | null;
  saved: TmaSaved | null;
}

export interface TmaDetail extends TmaCard {
  description: string;
  eligibility: string | null;
  deadlineNote: string | null;
  deadlineDate: string | null;
  level: string;
  verified: boolean;
  lastChecked: string | null;
  facts: [string, string][];
  reasons: string[];
  applyUrl: string | null;
  officialUrl: string;
  sources: string[];
  siteUrl: string;
}

export interface TmaMe {
  firstName: string | null;
  language: Locale;
  grade: number | null;
  hasProfile: boolean;
  /** Pro subscribers never see the Pro promo. */
  pro: boolean;
  proUrl: string | null;
}

export function placeOf(o: PublicOpportunity, t: T, locale: Locale): string {
  if (o.format === "online") return t("opp.online");
  return [o.city, countryName(o.country, locale)].filter(Boolean).join(", ") || t("catalog.online");
}

export function reasonTexts(m: MatchResult, t: T): string[] {
  return m.reasons.map((r) => (r.key === "subject" && r.subject ? t("reason.subject", { subject: t(`subject.${r.subject}`) }) : t(`reason.${r.key}`)));
}

export function toCard(o: PublicOpportunity, locale: Locale, match: MatchResult | null, saved: TmaSaved | null): TmaCard {
  const t = translator(locale);
  return {
    id: o.id,
    slug: o.slug,
    type: o.type,
    title: tr(o.title, locale),
    short: tr(o.short_description, locale),
    place: placeOf(o, t, locale),
    deadline: deadlineSummary(o, t, locale),
    state: o.deadline_state,
    match: match?.eligible ? { score: match.score } : null,
    saved,
  };
}

export function toDetail(o: PublicOpportunity, locale: Locale, match: MatchResult | null, saved: TmaSaved | null): TmaDetail {
  const t = translator(locale);
  const https = (u: string | null) => (u && /^https?:\/\//.test(u) ? u : null);
  return {
    ...toCard(o, locale, match, saved),
    description: tr(o.description, locale),
    eligibility: tr(o.eligibility_notes, locale) || null,
    deadlineNote: tr(o.deadline_note, locale) || null,
    deadlineDate: o.application_deadline && o.days_left !== null && o.days_left >= 0 ? o.application_deadline : null,
    level: t(`level.${o.level}`),
    verified: o.verification_status === "verified",
    lastChecked: o.last_verified_at ? formatDate(o.last_verified_at, locale) : null,
    facts: opportunityFacts(o, t, locale),
    reasons: match?.eligible ? reasonTexts(match, t) : [],
    applyUrl: https(o.application_url),
    officialUrl: https(o.official_url) ?? siteUrl(),
    sources: o.sources.filter((s) => /^https?:\/\//.test(s)),
    siteUrl: `${siteUrl()}/${locale}/opportunities/${o.slug}`,
  };
}

export function toAchievement(a: Achievement, locale: Locale) {
  const t = translator(locale);
  return {
    id: a.id,
    title: a.title,
    meta: [t(`achievementType.${a.type}`), a.level ? t(`level.${a.level}`) : null, a.date ? formatDate(a.date, locale) : null].filter(Boolean).join(" · "),
    result: a.result,
    description: a.description,
    hasProof: !!a.proof_file_path,
  };
}

export function meOf(user: AppUser, hasProfile: boolean): TmaMe {
  return { firstName: user.first_name, language: user.language, grade: user.grade, hasProfile, pro: isPro(user), proUrl: telegramBotLink("pro") };
}

/** Namespaces the Mini App renders on the client. */
const CLIENT_NAMESPACES = [
  "tma", "nav", "type", "typePlural", "subject", "format", "level", "funding", "cost", "mode", "deadline",
  "verification", "status", "achievementType", "reason", "catalog", "opp", "tracker", "portfolio", "errors",
  "profile", "outcome", "plan", "goal", "region", "budget", "english", "prepare", "prepStatus",
  "pro", "applicant", "testKind", "essayTag", "recommenderStatus", "documentKind", "exams", "trajectories",
] as const;

export function clientMessages(locale: Locale): Record<string, unknown> {
  const all = MESSAGES[locale] as Record<string, unknown>;
  return Object.fromEntries(CLIENT_NAMESPACES.map((ns) => [ns, all[ns]]));
}
