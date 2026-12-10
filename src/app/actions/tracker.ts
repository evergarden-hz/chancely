"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireUser } from "@/lib/auth/guard";
import { APPLICATION_STATUSES } from "@/lib/constants";
import { allow } from "@/lib/rate-limit";
import { SavedOpportunityUpsertSchema } from "@/lib/schemas";
import { toggleRemindFor, toggleSavedFor, updateSavedFor } from "@/lib/tracker";

const Id = z.uuid();

async function guard() {
  const user = await requireUser();
  if (!(await allow(`act:${user.id}`, 120, 60))) throw new Error("rate limited");
  return user;
}

function refresh() {
  revalidatePath("/[locale]", "layout");
}

/** Save / unsave (the button toggles). */
export async function toggleSaved(formData: FormData) {
  const user = await guard();
  await toggleSavedFor(user.id, Id.parse(formData.get("opportunity_id")), false);
  refresh();
}

/** Turn deadline reminders on/off (saving the opportunity if needed). */
export async function toggleRemind(formData: FormData) {
  const user = await guard();
  await toggleRemindFor(user.id, Id.parse(formData.get("opportunity_id")), true);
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
  await updateSavedFor(user.id, parsed);
  refresh();
}
