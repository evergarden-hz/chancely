import type { Locale } from "./types";

/** BCP 47 tags: Uzbek is written in Latin script on the site. */
export const INTL_LOCALE: Record<Locale, string> = { uz: "uz-Latn", ru: "ru-RU", en: "en-GB" };

export function formatDate(iso: string | null | undefined, locale: Locale, opts?: Intl.DateTimeFormatOptions): string {
  if (!iso) return "";
  const d = new Date(`${iso.slice(0, 10)}T12:00:00Z`);
  return new Intl.DateTimeFormat(INTL_LOCALE[locale], { day: "numeric", month: "long", year: "numeric", timeZone: "UTC", ...opts }).format(d);
}

export function formatDateRange(start: string | null, end: string | null, locale: Locale): string {
  if (start && end && start !== end) return `${formatDate(start, locale)} – ${formatDate(end, locale)}`;
  return formatDate(start ?? end, locale);
}

const RU_PREPOSITIONAL = ["январе", "феврале", "марте", "апреле", "мае", "июне", "июле", "августе", "сентябре", "октябре", "ноябре", "декабре"];

/** Month name; `inText` gives the form used after "in" ("в марте", "mart oyida", "in March"). */
export function monthName(month: number, locale: Locale, form: "standalone" | "inText" = "standalone"): string {
  if (form === "inText" && locale === "ru") return RU_PREPOSITIONAL[month - 1] ?? "";
  const name = new Intl.DateTimeFormat(INTL_LOCALE[locale], { month: "long", timeZone: "UTC" }).format(new Date(Date.UTC(2026, month - 1, 15)));
  if (form === "inText" && locale === "uz") return name.toLowerCase();
  return locale === "en" ? name : name.charAt(0).toUpperCase() + name.slice(1);
}

const countryNames = new Map<Locale, Intl.DisplayNames>();
export function countryName(code: string | null | undefined, locale: Locale): string {
  if (!code) return "";
  let dn = countryNames.get(locale);
  if (!dn) {
    dn = new Intl.DisplayNames([INTL_LOCALE[locale]], { type: "region" });
    countryNames.set(locale, dn);
  }
  try {
    return dn.of(code) ?? code;
  } catch {
    return code;
  }
}

export function formatMoney(amount: number, currency: string, locale: Locale): string {
  try {
    return new Intl.NumberFormat(INTL_LOCALE[locale], { style: "currency", currency, maximumFractionDigits: 0 }).format(amount);
  } catch {
    return `${amount} ${currency}`;
  }
}
