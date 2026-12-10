import "server-only";
import { db, must } from "./db/client";
import type { SavedOpportunityUpsert } from "./schemas";
import type { PublicOpportunity, SavedOpportunity } from "./types";

export async function savedFor(userId: string, opportunityId: string): Promise<SavedOpportunity | null> {
  const { data } = await db().from("saved_opportunities").select("*").eq("user_id", userId).eq("opportunity_id", opportunityId).maybeSingle();
  return (data as SavedOpportunity | null) ?? null;
}

export type TrackerItem = SavedOpportunity & { opportunity: PublicOpportunity | null };

export async function trackerItems(userId: string): Promise<TrackerItem[]> {
  const saved = must(await db().from("saved_opportunities").select("*").eq("user_id", userId).order("created_at", { ascending: false })) as SavedOpportunity[];
  if (!saved.length) return [];
  // The public view only has published records; an archived one still shows in the tracker by title.
  const ids = saved.map((s) => s.opportunity_id);
  const pub = must(await db().from("opportunities_public").select("*").in("id", ids)) as PublicOpportunity[];
  const byId = new Map(pub.map((o) => [o.id, o]));
  return saved.map((s) => ({ ...s, opportunity: byId.get(s.opportunity_id) ?? null }));
}

async function isPublic(opportunityId: string): Promise<boolean> {
  const { data } = await db().from("opportunities_public").select("id").eq("id", opportunityId).maybeSingle();
  return !!data;
}

/**
 * Save or unsave a published opportunity. Returns the new state (true = saved).
 * `remindOnSave`: the bot and the Mini App turn reminders on right away, the site leaves them off.
 */
export async function toggleSavedFor(userId: string, opportunityId: string, remindOnSave: boolean): Promise<boolean> {
  const existing = await savedFor(userId, opportunityId);
  if (existing) {
    await db().from("saved_opportunities").delete().eq("id", existing.id).eq("user_id", userId);
    return false;
  }
  if (!(await isPublic(opportunityId))) return false;
  await db().from("saved_opportunities").insert({ user_id: userId, opportunity_id: opportunityId, remind: remindOnSave });
  return true;
}

/** Flip deadline reminders. `saveIfMissing` saves the opportunity with reminders on. Returns the new value, or null if not saved. */
export async function toggleRemindFor(userId: string, opportunityId: string, saveIfMissing: boolean): Promise<boolean | null> {
  const existing = await savedFor(userId, opportunityId);
  if (existing) {
    await db().from("saved_opportunities").update({ remind: !existing.remind }).eq("id", existing.id).eq("user_id", userId);
    return !existing.remind;
  }
  if (!saveIfMissing || !(await isPublic(opportunityId))) return null;
  await db().from("saved_opportunities").insert({ user_id: userId, opportunity_id: opportunityId, remind: true });
  return true;
}

/** Update status / result / notes of a saved item (validated by SavedOpportunityUpsertSchema beforehand). */
export async function updateSavedFor(userId: string, patch: SavedOpportunityUpsert): Promise<void> {
  const { opportunity_id, ...fields } = patch;
  await db().from("saved_opportunities").update(fields).eq("user_id", userId).eq("opportunity_id", opportunity_id);
}

export async function removeSavedFor(userId: string, opportunityId: string): Promise<void> {
  await db().from("saved_opportunities").delete().eq("user_id", userId).eq("opportunity_id", opportunityId);
}
