import { formatDate, monthName } from "./format";
import type { T } from "./translator";
import type { Locale, PublicOpportunity } from "./types";

export interface DeadlineSummary {
  /** Exact date, "rolling", the usual month or the selection route. */
  main: string;
  /** "3 days left" while the deadline is open. */
  extra: string | null;
}

/** One deadline summary shared by the site, the bot and the Mini App. */
export function deadlineSummary(o: PublicOpportunity, t: T, locale: Locale): DeadlineSummary {
  if (o.application_deadline && o.days_left !== null && o.days_left >= 0)
    return { main: formatDate(o.application_deadline, locale), extra: t("deadline.daysLeft", { days: o.days_left }) };
  if (o.application_deadline) return { main: `${formatDate(o.application_deadline, locale)} · ${t("deadline.closed")}`, extra: null };
  if (o.tags.includes("rolling")) return { main: t("deadline.rolling"), extra: null };
  if (o.typical_deadline_month) return { main: t("deadline.usually", { month: monthName(o.typical_deadline_month, locale, "inText") }), extra: null };
  if (o.application_mode !== "direct") return { main: t(`mode.${o.application_mode}`), extra: null };
  return { main: t("deadline.none"), extra: null };
}
