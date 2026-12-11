"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireUser } from "@/lib/auth/guard";
import { deleteAchievementFor, type PortfolioError, prepareProofUploadFor, removeProofFor, saveAchievementFor } from "@/lib/portfolio-write";
import { allow } from "@/lib/rate-limit";

export interface PortfolioState {
  ok?: boolean;
  error?: PortfolioError;
}

const s = (v: FormDataEntryValue | null) => (v === null ? null : String(v).trim() || null);

/** Step 1 of a file upload: see prepareProofUploadFor. */
export async function prepareProofUpload(input: { file_name: string; mime_type: string; size: number }) {
  const user = await requireUser();
  if (!(await allow(`upload:${user.id}`, 20, 600))) return { error: "rate" as const };
  return prepareProofUploadFor(user.id, input);
}

/** Step 2: create or update the achievement (with the uploaded file path, if any). */
export async function saveAchievement(formData: FormData): Promise<PortfolioState> {
  const user = await requireUser();
  if (!(await allow(`act:${user.id}`, 120, 60))) return { error: "rate" };
  const res = await saveAchievementFor(user.id, {
    id: s(formData.get("id")),
    fields: {
      title: formData.get("title"),
      type: formData.get("type"),
      level: s(formData.get("level")),
      date: s(formData.get("date")),
      result: s(formData.get("result")),
      description: s(formData.get("description")),
      opportunity_id: s(formData.get("opportunity_id")),
    },
    proofPath: s(formData.get("proof_path")),
    proofName: s(formData.get("proof_name")),
  });
  if ("error" in res) return { error: res.error };
  revalidatePath("/[locale]/portfolio", "page");
  return { ok: true };
}

export async function deleteAchievement(formData: FormData) {
  const user = await requireUser();
  await deleteAchievementFor(user.id, z.uuid().parse(formData.get("id")));
  revalidatePath("/[locale]/portfolio", "page");
}

export async function removeProof(formData: FormData) {
  const user = await requireUser();
  await removeProofFor(user.id, z.uuid().parse(formData.get("id")));
  revalidatePath("/[locale]/portfolio", "page");
}
