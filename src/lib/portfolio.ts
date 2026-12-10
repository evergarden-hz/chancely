import "server-only";
import { db, must } from "./db/client";
import type { Achievement } from "./types";

export async function achievementsOf(userId: string): Promise<Achievement[]> {
  return must(
    await db().from("achievements").select("*").eq("user_id", userId).order("date", { ascending: false, nullsFirst: false }).order("created_at", { ascending: false }),
  ) as Achievement[];
}
