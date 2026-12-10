import { countryName, formatDateRange, formatMoney } from "./format";
import type { T } from "./translator";
import { tr, type Locale, type PublicOpportunity } from "./types";

/** "Who / where / cost / ..." rows of the opportunity page (empty rows dropped). Shared by the site and the Mini App. */
export function opportunityFacts(o: PublicOpportunity, t: T, locale: Locale): [string, string][] {
  const who = [
    o.grade_min !== null && o.grade_max !== null
      ? o.grade_min === o.grade_max ? t("opp.gradeOne", { grade: o.grade_min }) : t("opp.grades", { min: o.grade_min, max: o.grade_max })
      : null,
    o.age_min !== null && o.age_max !== null
      ? t("opp.ages", { min: o.age_min, max: o.age_max })
      : o.age_max !== null ? t("opp.ageMax", { max: o.age_max }) : o.age_min !== null ? t("opp.ageMin", { min: o.age_min }) : null,
  ].filter(Boolean).join(" · ");

  const where = [o.format ? t(`format.${o.format}`) : null, o.city, o.country ? countryName(o.country, locale) : null].filter(Boolean).join(", ");
  const cost = o.cost_type === "free" ? t("cost.free") : o.cost_type === "paid" ? (o.fee_amount ? formatMoney(o.fee_amount, o.fee_currency ?? "USD", locale) : t("cost.paid")) : null;

  const facts: [string, string | null][] = [
    [t("opp.organizer"), o.organizer],
    [t("opp.who"), who || null],
    [t("opp.where"), where || null],
    [t("opp.dates"), o.event_start || o.event_end ? formatDateRange(o.event_start, o.event_end, locale) : null],
    [t("opp.cost"), cost],
    [t("opp.funding"), o.funding ? t(`funding.${o.funding}`) : null],
    [t("opp.howToApply"), t(`mode.${o.application_mode}`)],
    [t("opp.language"), [o.min_english_level && o.min_english_level !== "none" ? t("opp.minEnglish", { level: o.min_english_level.toUpperCase() }) : null, tr(o.language_requirements, locale) || null].filter(Boolean).join(". ") || null],
    [t("opp.subjects"), o.subjects.map((s) => t(`subject.${s}`)).join(", ") || null],
  ];
  return facts.filter((f): f is [string, string] => !!f[1]);
}
