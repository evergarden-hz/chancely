import "server-only";
import { db, must } from "./db/client";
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
