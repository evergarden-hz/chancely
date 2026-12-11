import { db } from "@/lib/db/client";
import { matchProfileOf } from "@/lib/profile";
import { clientMessages, meOf } from "@/lib/tma/present";
import { asLocale, fail, json, readJson, withTmaUser } from "@/lib/tma/route";
import type { AppUser } from "@/lib/types";

export const runtime = "nodejs";

/** Change the interface language (shared with the bot and the site). */
export async function PATCH(req: Request) {
  return withTmaUser(req, async (user) => {
    const body = (await readJson(req)) as { language?: unknown } | null;
    const language = asLocale(body?.language);
    if (!language) return fail("invalid", 400);
    const { data, error } = await db().from("users").update({ language }).eq("id", user.id).select("*").single();
    if (error || !data) return fail("generic", 500);
    const updated = data as AppUser;
    return json({ me: meOf(updated, !!matchProfileOf(updated)), messages: clientMessages(updated.language) });
  });
}
