import "server-only";
import { PROOF_BUCKET } from "./constants";
import { db } from "./db/client";

/**
 * Delete a user and everything linked to them (spec §9): uploaded files first, then the row.
 * saved_opportunities, achievements, notification_log, dismissed_opportunities: ON DELETE CASCADE.
 * submissions keep the suggested link but lose the author (ON DELETE SET NULL).
 */
export async function deleteUserAndData(userId: string): Promise<boolean> {
  const { data: row } = await db().from("users").select("auth_user_id").eq("id", userId).maybeSingle();
  const bucket = db().storage.from(PROOF_BUCKET);
  for (let i = 0; i < 100; i++) {
    const { data: files, error } = await bucket.list(userId, { limit: 100 });
    if (error) return false;
    if (!files?.length) break;
    const { error: rmError } = await bucket.remove(files.map((f) => `${userId}/${f.name}`));
    if (rmError) return false;
  }
  const { error } = await db().from("users").delete().eq("id", userId);
  if (error) return false;
  // The Google / email login too, so the email address can be used again and nothing stays behind.
  const authId = (row as { auth_user_id: string | null } | null)?.auth_user_id;
  if (authId) {
    const { error: authError } = await db().auth.admin.deleteUser(authId);
    if (authError) console.error("auth user delete failed", authError.message);
  }
  return true;
}
