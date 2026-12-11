import "server-only";
import { DOCS_BUCKET, PROOF_BUCKET } from "./constants";
import { db } from "./db/client";

/** Remove every file in `<userId>/` of a bucket. False if storage failed. */
export async function emptyUserFolder(bucketName: string, userId: string): Promise<boolean> {
  const bucket = db().storage.from(bucketName);
  for (let i = 0; i < 100; i++) {
    const { data: files, error } = await bucket.list(userId, { limit: 100 });
    if (error) return false;
    if (!files?.length) return true;
    if ((await bucket.remove(files.map((f) => `${userId}/${f.name}`))).error) return false;
  }
  return false;
}

/**
 * Delete a user and everything linked to them (spec §9): uploaded files first, then the row.
 * saved_opportunities, achievements, notification_log, dismissed_opportunities and the v2
 * applicant tables (profile, documents, tests, essays, recommenders): ON DELETE CASCADE.
 * submissions keep the suggested link but lose the author (ON DELETE SET NULL).
 */
export async function deleteUserAndData(userId: string): Promise<boolean> {
  const { data: row } = await db().from("users").select("auth_user_id").eq("id", userId).maybeSingle();
  for (const bucket of [PROOF_BUCKET, DOCS_BUCKET]) if (!(await emptyUserFolder(bucket, userId))) return false;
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
