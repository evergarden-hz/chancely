import { safeReturnPath } from "../site";
import type { AppUser } from "../types";

/** Where to go after a login: the saved `gc_next` path, else home (or the profile for a new user). */
export function afterLoginPath(user: Pick<AppUser, "onboarding_completed_at">, locale: string, rawNext: string | undefined): string {
  let next = rawNext ?? "";
  try {
    next = decodeURIComponent(next);
  } catch {
    next = "";
  }
  const safe = safeReturnPath(next);
  return safe !== "/" ? safe : `/${locale}${user.onboarding_completed_at ? "" : "/profile"}`;
}
