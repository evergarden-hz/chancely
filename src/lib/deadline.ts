import { daysBetween } from "./schemas/common";
import { formatDate, INTL_LOCALE, monthName } from "./format";
import type { T } from "./translator";
import type { Locale, PublicOpportunity } from "./types";

export interface DeadlineSummary {
  /** Exact date, "rolling", the usual month or the selection route. */
  main: string;
  /** "3 days left" while the deadline is open. */
  extra: string | null;
  /** The ticket stub on cards: a big value ("22", "Mar", "∞") over a short unit ("days left"). */
  stub: DeadlineStub;
}

export interface DeadlineStub {
  value: string;
  unit: string;
  tone: "urgent" | "open" | "muted";
}

function shortMonth(month: number, locale: Locale): string {
  return new Intl.DateTimeFormat(INTL_LOCALE[locale], { month: "short", timeZone: "UTC" })
    .format(new Date(Date.UTC(2026, month - 1, 15)))
    .replace(".", "");
}

function stubOf(o: PublicOpportunity, t: T, locale: Locale): DeadlineStub {
  if (o.application_deadline && o.days_left !== null && o.days_left >= 0)
    return { value: String(o.days_left), unit: t("stub.days", { days: o.days_left }), tone: o.deadline_state === "closing_soon" ? "urgent" : "open" };
  if (o.application_deadline) return { value: shortMonth(Number(o.application_deadline.slice(5, 7)), locale), unit: t("stub.closed"), tone: "muted" };
  if (o.tags.includes("rolling")) return { value: "∞", unit: t("stub.rolling"), tone: "open" };
  if (o.typical_deadline_month) return { value: shortMonth(o.typical_deadline_month, locale), unit: t("stub.usually"), tone: "muted" };
  if (o.application_mode !== "direct") return { value: "—", unit: t("stub.selection"), tone: "muted" };
  return { value: "—", unit: t("stub.none"), tone: "muted" };
}

/** One deadline summary shared by the site, the bot and the Mini App. */
export function deadlineSummary(o: PublicOpportunity, t: T, locale: Locale): DeadlineSummary {
  return { ...deadlineText(o, t, locale), stub: stubOf(o, t, locale) };
}

function deadlineText(o: PublicOpportunity, t: T, locale: Locale): Omit<DeadlineSummary, "stub"> {
  if (o.application_deadline && o.days_left !== null && o.days_left >= 0)
    return { main: formatDate(o.application_deadline, locale), extra: t("deadline.daysLeft", { days: o.days_left }) };
  if (o.application_deadline) return { main: `${formatDate(o.application_deadline, locale)} · ${t("deadline.closed")}`, extra: null };
  if (o.tags.includes("rolling")) return { main: t("deadline.rolling"), extra: null };
  if (o.typical_deadline_month) return { main: t("deadline.usually", { month: monthName(o.typical_deadline_month, locale, "inText") }), extra: null };
  if (o.application_mode !== "direct") return { main: t(`mode.${o.application_mode}`), extra: null };
  return { main: t("deadline.none"), extra: null };
}

/** Tracker reminders due today: the day before an interview and on results day (only while there is no outcome). */
export function trackerRemindersDue(row: { interview_on: string | null; results_on: string | null }, today: string): { kind: "interview" | "results"; date: string }[] {
  const due: { kind: "interview" | "results"; date: string }[] = [];
  if (row.interview_on && daysBetween(today, row.interview_on) === 1) due.push({ kind: "interview", date: row.interview_on });
  if (row.results_on && row.results_on === today) due.push({ kind: "results", date: row.results_on });
  return due;
}
