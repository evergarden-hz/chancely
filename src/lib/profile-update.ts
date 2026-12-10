import "server-only";
import { db } from "./db/client";
import type { UserProfileUpdate } from "./schemas";
import type { AppUser } from "./types";

/**
 * Save a validated profile update (site form and Mini App). The first time grade, region,
 * interests and goals are all set, onboarding counts as completed.
 */
export async function saveProfile(user: AppUser, p: UserProfileUpdate): Promise<AppUser | null> {
  const row: Record<string, unknown> = { ...p };
  const merged = { ...user, ...p };
  if (!user.onboarding_completed_at && merged.grade && merged.region && merged.interests?.length && merged.goals?.length) {
    row.onboarding_completed_at = new Date().toISOString();
  }
  const { data, error } = await db().from("users").update(row).eq("id", user.id).select("*").single();
  return error || !data ? null : (data as AppUser);
}
