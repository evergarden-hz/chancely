"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireUser } from "@/lib/auth/guard";
import { PROOF_BUCKET } from "@/lib/constants";
import { db } from "@/lib/db/client";
import { allow } from "@/lib/rate-limit";
import { AchievementInputSchema, ProofUploadSchema } from "@/lib/schemas";

export interface PortfolioState {
  ok?: boolean;
  error?: "invalid" | "rate" | "generic" | "fileTooBig" | "fileType";
}

const EXT: Record<string, string> = { "application/pdf": "pdf", "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };
const s = (v: FormDataEntryValue | null) => (v === null ? null : String(v).trim() || null);

/**
 * Step 1 of a file upload: the browser uploads straight to Supabase Storage with a one-time
 * signed URL (Vercel functions accept at most 4.5 MB per request, so files do not pass through us).
 * The bucket itself enforces the 5 MB limit and the MIME whitelist.
 */
export async function prepareProofUpload(input: { file_name: string; mime_type: string; size: number }) {
  const user = await requireUser();
  if (!(await allow(`upload:${user.id}`, 20, 600))) return { error: "rate" as const };
  const parsed = ProofUploadSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues.some((i) => i.path[0] === "size") ? ("fileTooBig" as const) : ("fileType" as const) };
  }
  const path = `${user.id}/${randomUUID()}.${EXT[parsed.data.mime_type]}`;
  const { data, error } = await db().storage.from(PROOF_BUCKET).createSignedUploadUrl(path);
  if (error || !data) return { error: "generic" as const };
  return { path, token: data.token };
}

async function proofExists(userId: string, path: string): Promise<boolean> {
  const name = path.slice(userId.length + 1);
  const { data } = await db().storage.from(PROOF_BUCKET).list(userId, { search: name, limit: 1 });
  return !!data?.some((f) => f.name === name);
}

async function removeFile(path: string | null) {
  if (path) await db().storage.from(PROOF_BUCKET).remove([path]);
}

/** Step 2: create or update the achievement (with the uploaded file path, if any). */
export async function saveAchievement(formData: FormData): Promise<PortfolioState> {
  const user = await requireUser();
  if (!(await allow(`act:${user.id}`, 120, 60))) return { error: "rate" };

  const parsed = AchievementInputSchema.safeParse({
    title: formData.get("title"),
    type: formData.get("type"),
    level: s(formData.get("level")),
    date: s(formData.get("date")),
    result: s(formData.get("result")),
    description: s(formData.get("description")),
    opportunity_id: s(formData.get("opportunity_id")),
  });
  if (!parsed.success) return { error: "invalid" };

  const row: Record<string, unknown> = { ...parsed.data };
  const proofPath = s(formData.get("proof_path"));
  if (proofPath) {
    if (!proofPath.startsWith(`${user.id}/`) || !/^[0-9a-f-]{36}\/[0-9a-f-]{36}\.(pdf|jpg|png|webp)$/.test(proofPath) || !(await proofExists(user.id, proofPath))) {
      return { error: "invalid" };
    }
    row.proof_file_path = proofPath;
    row.proof_file_name = (s(formData.get("proof_name")) ?? "file").replace(/[\u0000-\u001f]/g, "").slice(0, 200);
  }

  const id = s(formData.get("id"));
  if (id) {
    if (!z.uuid().safeParse(id).success) return { error: "invalid" };
    const { data: current } = await db().from("achievements").select("proof_file_path").eq("id", id).eq("user_id", user.id).maybeSingle();
    if (!current) return { error: "invalid" };
    const { error } = await db().from("achievements").update(row).eq("id", id).eq("user_id", user.id);
    if (error) return { error: "generic" };
    if (proofPath && current.proof_file_path && current.proof_file_path !== proofPath) await removeFile(current.proof_file_path);
  } else {
    const { error } = await db().from("achievements").insert({ ...row, user_id: user.id });
    if (error) {
      await removeFile(proofPath);
      return { error: "generic" };
    }
  }
  revalidatePath("/[locale]/portfolio", "page");
  return { ok: true };
}

export async function deleteAchievement(formData: FormData) {
  const user = await requireUser();
  const id = z.uuid().parse(formData.get("id"));
  const { data } = await db().from("achievements").select("proof_file_path").eq("id", id).eq("user_id", user.id).maybeSingle();
  if (!data) return;
  await removeFile(data.proof_file_path);
  await db().from("achievements").delete().eq("id", id).eq("user_id", user.id);
  revalidatePath("/[locale]/portfolio", "page");
}

export async function removeProof(formData: FormData) {
  const user = await requireUser();
  const id = z.uuid().parse(formData.get("id"));
  const { data } = await db().from("achievements").select("proof_file_path").eq("id", id).eq("user_id", user.id).maybeSingle();
  if (!data?.proof_file_path) return;
  await removeFile(data.proof_file_path);
  await db().from("achievements").update({ proof_file_path: null, proof_file_name: null }).eq("id", id).eq("user_id", user.id);
  revalidatePath("/[locale]/portfolio", "page");
}
