"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireUser } from "@/lib/auth/guard";
import { APPLICATION_STATUSES } from "@/lib/constants";
import { db } from "@/lib/db/client";
import { allow } from "@/lib/rate-limit";
import { SavedOpportunityUpsertSchema } from "@/lib/schemas";

const Id = z.uuid();

async function guard() {
  const user = await requireUser();
  if (!(await allow(`act:${user.id}`, 120, 60))) throw new Error("rate limited");
  return user;
}

async function opportunityIsPublic(id: string): Promise<boolean> {
  const { data } = await db().from("opportunities_public").select("id").eq("id", id).maybeSingle();
  return !!data;
}

function refresh() {
  revalidatePath("/[locale]", "layout");
}

/** Save / unsave (the button toggles). */
export async function toggleSaved(formData: FormData) {
  const user = await guard();
  const id = Id.parse(formData.get("opportunity_id"));
  const { data: existing } = await db().from("saved_opportunities").select("id").eq("user_id", user.id).eq("opportunity_id", id).maybeSingle();
  if (existing) {
    await db().from("saved_opportunities").delete().eq("id", existing.id).eq("user_id", user.id);
  } else if (await opportunityIsPublic(id)) {
    await db().from("saved_opportunities").insert({ user_id: user.id, opportunity_id: id, remind: false });
  }
  refresh();
}

/** Turn deadline reminders on/off (saving the opportunity if needed). */
export async function toggleRemind(formData: FormData) {
  const user = await guard();
  const id = Id.parse(formData.get("opportunity_id"));
  const { data: existing } = await db().from("saved_opportunities").select("id, remind").eq("user_id", user.id).eq("opportunity_id", id).maybeSingle();
  if (existing) {
    await db().from("saved_opportunities").update({ remind: !existing.remind }).eq("id", existing.id).eq("user_id", user.id);
  } else if (await opportunityIsPublic(id)) {
    await db().from("saved_opportunities").insert({ user_id: user.id, opportunity_id: id, remind: true });
  }
  refresh();
}

export async function updateTrackerItem(formData: FormData) {
  const user = await guard();
  const status = String(formData.get("status") ?? "");
  const parsed = SavedOpportunityUpsertSchema.parse({
    opportunity_id: formData.get("opportunity_id"),
    status: (APPLICATION_STATUSES as readonly string[]).includes(status) ? status : undefined,
    result: String(formData.get("result") ?? "").trim() || null,
    notes: String(formData.get("notes") ?? "").trim() || null,
  });
  const { opportunity_id, ...patch } = parsed;
  await db().from("saved_opportunities").update(patch).eq("user_id", user.id).eq("opportunity_id", opportunity_id);
  refresh();
}
