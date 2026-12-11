"use server";

import { getLocale } from "next-intl/server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { editable } from "@/lib/admin";
import { requireAdmin } from "@/lib/auth/guard";
import { PUBLICATION_STATUSES } from "@/lib/constants";
import { db } from "@/lib/db/client";
import { getById } from "@/lib/opportunities";
import { allow } from "@/lib/rate-limit";
import { mergeAndValidate, OpportunityInputSchema, type OpportunityInput } from "@/lib/schemas";
import { todayInTashkent } from "@/lib/schemas/common";

export interface AdminState {
  ok?: boolean;
  errors?: string[];
}

async function guard() {
  const admin = await requireAdmin();
  if (!(await allow(`admin:${admin.id}`, 300, 60))) throw new Error("rate limited");
  return admin;
}

function refresh() {
  revalidatePath("/[locale]", "layout");
}

const issues = (e: z.ZodError) => e.issues.map((i) => `${i.path.join(".") || "(root)"}: ${i.message}`);

/** Create or replace an opportunity from the JSON editor (validated like seed data). */
export async function saveOpportunityJson(_prev: AdminState, formData: FormData): Promise<AdminState> {
  await guard();
  let json: unknown;
  try {
    json = JSON.parse(String(formData.get("json") ?? ""));
  } catch (e) {
    return { errors: [`JSON: ${(e as Error).message}`] };
  }
  const parsed = OpportunityInputSchema.safeParse(json);
  if (!parsed.success) return { errors: issues(parsed.error) };

  const id = String(formData.get("id") ?? "");
  if (id) {
    if (!z.uuid().safeParse(id).success) return { errors: ["bad id"] };
    const { error } = await db().from("opportunities").update(parsed.data).eq("id", id);
    if (error) return { errors: [error.message] };
    refresh();
    return { ok: true };
  }
  const { data, error } = await db().from("opportunities").insert(parsed.data).select("id").single();
  if (error) return { errors: [error.code === "23505" ? "slug: already exists" : error.message] };
  refresh();
  redirect(`/${await getLocale()}/admin/opportunities/${data.id}?saved=1`);
}

async function patch(id: string, change: Partial<OpportunityInput>): Promise<string | null> {
  const current = await getById(id);
  if (!current) return "not found";
  const merged = mergeAndValidate(editable(current) as OpportunityInput, change);
  if (!merged.success) return issues(merged.error).join("; ");
  const { error } = await db().from("opportunities").update(change).eq("id", id);
  return error ? error.message : null;
}

async function back(id: string, err: string | null) {
  refresh();
  const locale = await getLocale();
  redirect(`/${locale}/admin/opportunities/${id}${err ? `?error=${encodeURIComponent(err.slice(0, 500))}` : "?saved=1"}`);
}

/** "Checked today, data is correct". */
export async function markVerified(formData: FormData) {
  await guard();
  const id = z.uuid().parse(formData.get("id"));
  await back(id, await patch(id, { verification_status: "verified", last_verified_at: todayInTashkent() }));
}

/** "Checked today, the next round is not announced yet". */
export async function markCheckedNeedsCheck(formData: FormData) {
  await guard();
  const id = z.uuid().parse(formData.get("id"));
  await back(id, await patch(id, { verification_status: "needs_check", last_verified_at: todayInTashkent() }));
}

export async function setPublication(formData: FormData) {
  await guard();
  const id = z.uuid().parse(formData.get("id"));
  const status = z.enum(PUBLICATION_STATUSES).parse(formData.get("status"));
  await back(id, await patch(id, { status }));
}

export async function deleteOpportunity(formData: FormData) {
  await guard();
  const id = z.uuid().parse(formData.get("id"));
  const current = await getById(id);
  if (!current) return;
  if (formData.get("confirm") !== current.slug) return back(id, "type the slug to confirm deletion");
  const { error } = await db().from("opportunities").delete().eq("id", id);
  if (error) return back(id, error.message);
  refresh();
  redirect(`/${await getLocale()}/admin?tab=all&deleted=1`);
}

export async function reviewSubmission(formData: FormData) {
  const admin = await guard();
  const id = z.uuid().parse(formData.get("id"));
  const decision = z.enum(["approved", "rejected"]).parse(formData.get("decision"));
  const note = String(formData.get("note") ?? "").trim().slice(0, 2000) || null;
  const slug = String(formData.get("slug") ?? "").trim();
  let opportunityId: string | null = null;
  if (slug) {
    const { data } = await db().from("opportunities").select("id").eq("slug", slug).maybeSingle();
    opportunityId = data?.id ?? null;
  }
  await db()
    .from("submissions")
    .update({ status: decision, review_note: note, reviewed_by: admin.id, reviewed_at: new Date().toISOString(), opportunity_id: opportunityId })
    .eq("id", id)
    .eq("status", "pending");
  revalidatePath("/[locale]/admin", "page");
}
