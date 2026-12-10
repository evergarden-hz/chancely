import "server-only";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { PROOF_BUCKET } from "./constants";
import { db } from "./db/client";
import { AchievementInputSchema, ProofUploadSchema } from "./schemas";

/** Shared by the site's server actions and the Mini App API: both pass plain values, never a user id from the client. */

export type PortfolioError = "invalid" | "rate" | "generic" | "fileTooBig" | "fileType";

const EXT: Record<string, string> = { "application/pdf": "pdf", "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };

/**
 * Step 1 of a file upload: a one-time signed upload URL in the user's own folder.
 * The client uploads straight to Supabase Storage (serverless functions cap request bodies at ~4.5 MB);
 * the bucket itself enforces the 5 MB limit and the MIME whitelist.
 */
export async function prepareProofUploadFor(
  userId: string,
  input: unknown,
): Promise<{ path: string; token: string } | { error: PortfolioError }> {
  const parsed = ProofUploadSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues.some((i) => i.path[0] === "size") ? "fileTooBig" : "fileType" };
  }
  const path = `${userId}/${randomUUID()}.${EXT[parsed.data.mime_type]}`;
  const { data, error } = await db().storage.from(PROOF_BUCKET).createSignedUploadUrl(path);
  if (error || !data) return { error: "generic" };
  return { path, token: data.token };
}

async function proofExists(userId: string, path: string): Promise<boolean> {
  const name = path.slice(userId.length + 1);
  const { data } = await db().storage.from(PROOF_BUCKET).list(userId, { search: name, limit: 1 });
  return !!data?.some((f) => f.name === name);
}

export async function removeProofFile(path: string | null): Promise<void> {
  if (path) await db().storage.from(PROOF_BUCKET).remove([path]);
}

export interface AchievementWrite {
  id?: string | null;
  fields: Record<string, unknown>;
  proofPath?: string | null;
  proofName?: string | null;
}

/** Step 2: create or update an achievement (with the uploaded file path, if any). */
export async function saveAchievementFor(userId: string, w: AchievementWrite): Promise<{ ok: true } | { error: PortfolioError }> {
  const parsed = AchievementInputSchema.safeParse(w.fields);
  if (!parsed.success) return { error: "invalid" };

  const row: Record<string, unknown> = { ...parsed.data };
  const proofPath = w.proofPath || null;
  if (proofPath) {
    if (!proofPath.startsWith(`${userId}/`) || !/^[0-9a-f-]{36}\/[0-9a-f-]{36}\.(pdf|jpg|png|webp)$/.test(proofPath) || !(await proofExists(userId, proofPath))) {
      return { error: "invalid" };
    }
    row.proof_file_path = proofPath;
    row.proof_file_name = (w.proofName || "file").replace(/[\u0000-\u001f]/g, "").slice(0, 200);
  }

  if (w.id) {
    if (!z.uuid().safeParse(w.id).success) return { error: "invalid" };
    const { data: current } = await db().from("achievements").select("proof_file_path").eq("id", w.id).eq("user_id", userId).maybeSingle();
    if (!current) return { error: "invalid" };
    const { error } = await db().from("achievements").update(row).eq("id", w.id).eq("user_id", userId);
    if (error) return { error: "generic" };
    if (proofPath && current.proof_file_path && current.proof_file_path !== proofPath) await removeProofFile(current.proof_file_path);
  } else {
    const { error } = await db().from("achievements").insert({ ...row, user_id: userId });
    if (error) {
      await removeProofFile(proofPath);
      return { error: "generic" };
    }
  }
  return { ok: true };
}

/** Delete an achievement and its file. Returns false when it does not belong to the user. */
export async function deleteAchievementFor(userId: string, id: string): Promise<boolean> {
  if (!z.uuid().safeParse(id).success) return false;
  const { data } = await db().from("achievements").select("proof_file_path").eq("id", id).eq("user_id", userId).maybeSingle();
  if (!data) return false;
  await removeProofFile(data.proof_file_path);
  await db().from("achievements").delete().eq("id", id).eq("user_id", userId);
  return true;
}

export async function removeProofFor(userId: string, id: string): Promise<void> {
  if (!z.uuid().safeParse(id).success) return;
  const { data } = await db().from("achievements").select("proof_file_path").eq("id", id).eq("user_id", userId).maybeSingle();
  if (!data?.proof_file_path) return;
  await removeProofFile(data.proof_file_path);
  await db().from("achievements").update({ proof_file_path: null, proof_file_name: null }).eq("id", id).eq("user_id", userId);
}
