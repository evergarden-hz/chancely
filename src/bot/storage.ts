import type { StorageAdapter } from "grammy";
import { db } from "../lib/db/client";
import type { SessionData } from "./context";

/** grammY session storage in the bot_sessions table (key = chat id). */
export const postgresStorage: StorageAdapter<SessionData> = {
  async read(key) {
    const { data } = await db().from("bot_sessions").select("value").eq("key", key).maybeSingle();
    return (data?.value as SessionData | undefined) ?? undefined;
  },
  async write(key, value) {
    await db().from("bot_sessions").upsert({ key, value, updated_at: new Date().toISOString() });
  },
  async delete(key) {
    await db().from("bot_sessions").delete().eq("key", key);
  },
};
