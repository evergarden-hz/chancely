"use server";

import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth/guard";
import { clearSessionCookie } from "@/lib/auth/session";
import { LOCALES, PROOF_BUCKET } from "@/lib/constants";
import { db } from "@/lib/db/client";
import { allow } from "@/lib/rate-limit";
import { UserProfileUpdateSchema } from "@/lib/schemas";

export interface FormState {
  ok?: boolean;
  error?: "invalid" | "rate" | "generic";
  fields?: string[];
}

const nullable = (v: FormDataEntryValue | null) => (v === null || v === "" ? null : String(v));

export async function updateProfile(_prev: FormState, formData: FormData): Promise<FormState> {
  const user = await requireUser();
  if (!(await allow(`profile:${user.id}`, 30, 60))) return { error: "rate" };

  const grade = nullable(formData.get("grade"));
  const parsed = UserProfileUpdateSchema.safeParse({
    language: formData.get("language"),
    grade: grade === null ? null : Number(grade),
    region: nullable(formData.get("region")),
    interests: formData.getAll("interests").map(String),
    goals: formData.getAll("goals").map(String),
    target_countries: formData.getAll("target_countries").map(String),
    budget_preference: formData.get("budget_preference"),
    english_level: nullable(formData.get("english_level")),
    notifications_enabled: formData.get("notifications_enabled") === "on",
    digest_frequency: formData.get("digest") === "on" ? "weekly" : "off",
  });
  if (!parsed.success) return { error: "invalid", fields: parsed.error.issues.map((i) => String(i.path[0])) };

  const p = parsed.data;
  const row: Record<string, unknown> = { ...p };
  if (!user.onboarding_completed_at && p.grade && p.region && p.interests?.length && p.goals?.length) {
    row.onboarding_completed_at = new Date().toISOString();
  }
  const { error } = await db().from("users").update(row).eq("id", user.id);
  if (error) return { error: "generic" };
  return { ok: true };
}

/** Delete the account and everything linked to it (spec §9). Uploaded files go first. */
export async function deleteAccount(_prev: FormState, formData: FormData): Promise<FormState> {
  const user = await requireUser();
  if (formData.get("confirm") !== "DELETE") return { error: "invalid", fields: ["confirm"] };
  if (!(await allow(`delete:${user.id}`, 5, 600))) return { error: "rate" };

  const bucket = db().storage.from(PROOF_BUCKET);
  for (;;) {
    const { data: files, error } = await bucket.list(user.id, { limit: 100 });
    if (error) return { error: "generic" };
    if (!files?.length) break;
    const { error: rmError } = await bucket.remove(files.map((f) => `${user.id}/${f.name}`));
    if (rmError) return { error: "generic" };
  }
  // saved_opportunities, achievements, notification_log, dismissed: ON DELETE CASCADE.
  // submissions keep the suggested link but lose the author (ON DELETE SET NULL).
  const { error } = await db().from("users").delete().eq("id", user.id);
  if (error) return { error: "generic" };

  await clearSessionCookie();
  const locale = String(formData.get("locale"));
  redirect(`/${(LOCALES as readonly string[]).includes(locale) ? locale : "uz"}?deleted=1`);
}
