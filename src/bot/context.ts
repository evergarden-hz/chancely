import type { Context, LazySessionFlavor } from "grammy";
import type { AppUser, Locale } from "../lib/types";
import type { T } from "./i18n";

export interface SessionData {
  /** Last search query, for paging through results. */
  q?: string;
}

export type BotContext = Context &
  LazySessionFlavor<SessionData> & {
    user: AppUser;
    locale: Locale;
    t: T;
  };
