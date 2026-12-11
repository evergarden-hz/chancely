import { z } from "zod";
import { LOCALES } from "../constants";

/** Non-empty trimmed string. */
export const nonEmpty = (max: number) => z.string().trim().min(1).max(max);

/** {"uz": "...", "ru": "...", "en": "..."}: all three required and non-empty (mirrors public.is_localized). */
export const localizedText = (max = 5000) =>
  z.strictObject({
    uz: nonEmpty(max),
    ru: nonEmpty(max),
    en: nonEmpty(max),
  });

export type LocalizedText = z.infer<ReturnType<typeof localizedText>>;
export type Locale = (typeof LOCALES)[number];

/** http(s) URL only (mirrors public.is_http_url). */
export const httpUrl = z.httpUrl({ error: "Must be an http(s) URL" }).max(2000);

/** Calendar date "YYYY-MM-DD". */
export const isoDate = z.iso.date();

/** ISO 3166-1 alpha-2, upper case. */
export const countryCode = z.string().regex(/^[A-Z]{2}$/, "ISO 3166-1 alpha-2, upper case (e.g. UZ, US)");

/** ISO 4217, upper case. */
export const currencyCode = z.string().regex(/^[A-Z]{3}$/, "ISO 4217, upper case (e.g. USD, UZS)");

export const slug = z
  .string()
  .max(120)
  .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "lowercase latin letters, digits and single dashes");

export const uuid = z.uuid();

/** Today's date (YYYY-MM-DD) in Tashkent. */
export function todayInTashkent(now: Date = new Date()): string {
  // en-CA formats as YYYY-MM-DD.
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Tashkent",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}

/** YYYY-MM-DD plus a number of days (negative to go back). */
export function addDays(iso: string, days: number): string {
  return new Date(Date.parse(`${iso}T00:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10);
}

/** Days between two YYYY-MM-DD dates (b - a). */
export function daysBetween(a: string, b: string): number {
  const ms = Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`);
  return Math.round(ms / 86_400_000);
}

/** ISO week like "2026-W50", used in the digest dedupe key. */
export function isoWeek(dateIso: string): string {
  const d = new Date(`${dateIso}T00:00:00Z`);
  const day = (d.getUTCDay() + 6) % 7;
  d.setUTCDate(d.getUTCDate() - day + 3);
  const firstThursday = new Date(Date.UTC(d.getUTCFullYear(), 0, 4));
  const week = 1 + Math.round(((d.getTime() - firstThursday.getTime()) / 86_400_000 - 3 + ((firstThursday.getUTCDay() + 6) % 7)) / 7);
  return `${d.getUTCFullYear()}-W${String(week).padStart(2, "0")}`;
}
