import "server-only";
import { PROOF_BUCKET } from "./constants";
import { db } from "./db/client";

/**
 * Delete a user and everything linked to them (spec §9): uploaded files first, then the row.
 * saved_opportunities, achievements, notification_log, dismissed_opportunities: ON DELETE CASCADE.
 * submissions keep the suggested link but lose the author (ON DELETE SET NULL).
 */
export async function deleteUserAndData(userId: string): Promise<boolean> {
  const bucket = db().storage.from(PROOF_BUCKET);
  for (let i = 0; i < 100; i++) {
    const { data: files, error } = await bucket.list(userId, { limit: 100 });
    if (error) return false;
    if (!files?.length) break;
    const { error: rmError } = await bucket.remove(files.map((f) => `${userId}/${f.name}`));
    if (rmError) return false;
  }
  const { error } = await db().from("users").delete().eq("id", userId);
  return !error;
}
