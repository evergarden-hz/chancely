"use server";

import { getCurrentUser } from "@/lib/auth/session";
import { db } from "@/lib/db/client";
import { allow, clientIp } from "@/lib/rate-limit";
import { SubmissionInputSchema } from "@/lib/schemas";

export interface SuggestState {
  ok?: boolean;
  error?: "invalid" | "rate" | "generic";
}

export async function submitSuggestion(_prev: SuggestState, formData: FormData): Promise<SuggestState> {
  const user = await getCurrentUser();
  // Anonymous suggestions are allowed, so limit by IP as well as by account.
  if (!(await allow(`suggest:${user?.id ?? (await clientIp())}`, 5, 3600))) return { error: "rate" };
  const type = String(formData.get("type") ?? "");
  const parsed = SubmissionInputSchema.safeParse({
    title: formData.get("title"),
    url: String(formData.get("url") ?? "").trim(),
    type: type || null,
    comment: String(formData.get("comment") ?? "").trim() || null,
  });
  if (!parsed.success) return { error: "invalid" };
  const { error } = await db().from("submissions").insert({ ...parsed.data, user_id: user?.id ?? null });
  return error ? { error: "generic" } : { ok: true };
}
