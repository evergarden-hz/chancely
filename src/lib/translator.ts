import { createTranslator } from "use-intl/core";
import en from "../../messages/en.json";
import ru from "../../messages/ru.json";
import uz from "../../messages/uz.json";
import { APP_TIMEZONE } from "./constants";
import type { Locale } from "./types";

export const MESSAGES = { uz, ru, en } as const;

/**
 * Untyped key -> string translator over the site's dictionaries. Works outside a Next.js request
 * (bot, cron, Mini App API), where next-intl's request-scoped helpers are not available.
 */
export type T = (key: string, values?: Record<string, string | number | boolean | Date>) => string;

const cache = new Map<Locale, T>();
export function translator(locale: Locale): T {
  let t = cache.get(locale);
  if (!t) {
    const tr = createTranslator({ locale, messages: MESSAGES[locale], timeZone: APP_TIMEZONE });
    t = (key, values) => (tr as unknown as (k: string, v?: object) => string)(key, values);
    cache.set(locale, t);
  }
  return t;
}
