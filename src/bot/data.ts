import { db, must } from "../lib/db/client";
import { rankOpportunities, type MatchResult } from "../lib/matching";
import { getPublicBySlug, listPublic } from "../lib/opportunities";
import { matchProfileOf } from "../lib/profile";
import type { AppUser, PublicOpportunity } from "../lib/types";

export async function savedMap(userId: string): Promise<Map<string, { remind: boolean; status: string }>> {
  const rows = must(await db().from("saved_opportunities").select("opportunity_id, remind, status").eq("user_id", userId)) as {
    opportunity_id: string;
    remind: boolean;
    status: string;
  }[];
  return new Map(rows.map((r) => [r.opportunity_id, { remind: r.remind, status: r.status }]));
}

async function dismissedIds(userId: string): Promise<Set<string>> {
  const rows = must(await db().from("dismissed_opportunities").select("opportunity_id").eq("user_id", userId)) as { opportunity_id: string }[];
  return new Set(rows.map((r) => r.opportunity_id));
}

/** Top matches that the user has not saved or dismissed yet. */
export async function picksFor(user: AppUser, n: number, pool?: PublicOpportunity[]): Promise<(PublicOpportunity & { match: MatchResult })[]> {
  const profile = matchProfileOf(user);
  if (!profile) return [];
  const [all, saved, dismissed] = await Promise.all([pool ? Promise.resolve(pool) : listPublic({}), savedMap(user.id), dismissedIds(user.id)]);
  return rankOpportunities(all, profile)
    .filter((o) => !saved.has(o.id) && !dismissed.has(o.id))
    .slice(0, n);
}

export async function publicById(id: string): Promise<PublicOpportunity | null> {
  if (!/^[0-9a-f-]{36}$/.test(id)) return null;
  const { data } = await db().from("opportunities_public").select("*").eq("id", id).maybeSingle();
  return (data as PublicOpportunity | null) ?? null;
}

export { getPublicBySlug };

/** Save or unsave. Returns the new state. Saving from the bot turns reminders on. */
export async function toggleSave(userId: string, opportunityId: string): Promise<boolean> {
  const { data } = await db().from("saved_opportunities").select("id").eq("user_id", userId).eq("opportunity_id", opportunityId).maybeSingle();
  if (data) {
    await db().from("saved_opportunities").delete().eq("id", data.id).eq("user_id", userId);
    return false;
  }
  await db().from("saved_opportunities").insert({ user_id: userId, opportunity_id: opportunityId, remind: true });
  return true;
}

export async function toggleRemind(userId: string, opportunityId: string): Promise<boolean | null> {
  const { data } = await db().from("saved_opportunities").select("id, remind").eq("user_id", userId).eq("opportunity_id", opportunityId).maybeSingle();
  if (!data) return null;
  await db().from("saved_opportunities").update({ remind: !data.remind }).eq("id", data.id).eq("user_id", userId);
  return !data.remind;
}

export async function dismiss(userId: string, opportunityId: string): Promise<void> {
  await db().from("dismissed_opportunities").upsert({ user_id: userId, opportunity_id: opportunityId }, { onConflict: "user_id,opportunity_id", ignoreDuplicates: true });
}

/** Saved items with their opportunity (published ones only), nearest deadline first. */
export async function savedList(userId: string): Promise<PublicOpportunity[]> {
  const saved = await savedMap(userId);
  if (!saved.size) return [];
  const rows = must(await db().from("opportunities_public").select("*").in("id", [...saved.keys()])) as PublicOpportunity[];
  return rows;
}

/** Most common countries in the catalogue, for the onboarding keyboard. */
export async function topCountries(limit: number): Promise<string[]> {
  const rows = must(await db().from("opportunities_public").select("country")) as { country: string | null }[];
  const counts = new Map<string, number>();
  for (const r of rows) if (r.country) counts.set(r.country, (counts.get(r.country) ?? 0) + 1);
  return [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, limit).map(([c]) => c);
}
