import { z } from "zod";
import { APPLICATION_STATUSES } from "@/lib/constants";
import { db, must } from "@/lib/db/client";
import { byDeadline } from "@/lib/opportunities";
import { toCard } from "@/lib/tma/present";
import { fail, json, readJson, withTmaUser } from "@/lib/tma/route";
import { removeSavedFor, savedFor, toggleRemindFor, toggleSavedFor, trackerItems, updateSavedFor } from "@/lib/tracker";
import { tr, type LocalizedText } from "@/lib/types";

export const runtime = "nodejs";

/** "My applications": saved opportunities with status, reminders, result and notes. */
export async function GET(req: Request) {
  return withTmaUser(req, async (user) => {
    const items = await trackerItems(user.id);
    // Archived records are not in the public view: show them by title only.
    const missing = items.filter((i) => !i.opportunity).map((i) => i.opportunity_id);
    const titles = new Map<string, string>();
    if (missing.length) {
      const rows = must(await db().from("opportunities").select("id, title").in("id", missing)) as { id: string; title: LocalizedText }[];
      for (const r of rows) titles.set(r.id, tr(r.title, user.language));
    }
    const sorted = [...items].sort((a, b) => (a.opportunity && b.opportunity ? byDeadline(a.opportunity, b.opportunity) : a.opportunity ? -1 : b.opportunity ? 1 : 0));
    return json({
      items: sorted.map((i) => {
        const saved = { status: i.status, remind: i.remind, result: i.result, notes: i.notes };
        return {
          opportunityId: i.opportunity_id,
          saved,
          card: i.opportunity ? toCard(i.opportunity, user.language, null, saved) : null,
          title: i.opportunity ? null : (titles.get(i.opportunity_id) ?? "—"),
        };
      }),
    });
  });
}

const Body = z.discriminatedUnion("action", [
  z.strictObject({ action: z.literal("toggle"), opportunity_id: z.uuid() }),
  z.strictObject({ action: z.literal("remind"), opportunity_id: z.uuid() }),
  z.strictObject({ action: z.literal("remove"), opportunity_id: z.uuid() }),
  z.strictObject({
    action: z.literal("update"),
    opportunity_id: z.uuid(),
    status: z.enum(APPLICATION_STATUSES).optional(),
    result: z.string().trim().max(500).nullable().optional(),
    notes: z.string().trim().max(5000).nullable().optional(),
  }),
]);

export async function POST(req: Request) {
  return withTmaUser(
    req,
    async (user) => {
      const body = Body.safeParse(await readJson(req));
      if (!body.success) return fail("invalid", 400);
      const b = body.data;
      if (b.action === "toggle") await toggleSavedFor(user.id, b.opportunity_id, true);
      else if (b.action === "remind") await toggleRemindFor(user.id, b.opportunity_id, true);
      else if (b.action === "remove") await removeSavedFor(user.id, b.opportunity_id);
      else {
        const { action: _a, ...patch } = b;
        // Only the fields that were sent change; an empty string clears a field.
        if (patch.result !== undefined) patch.result = patch.result || null;
        if (patch.notes !== undefined) patch.notes = patch.notes || null;
        await updateSavedFor(user.id, patch);
      }
      const s = await savedFor(user.id, b.opportunity_id);
      return json({ saved: s ? { status: s.status, remind: s.remind, result: s.result, notes: s.notes } : null });
    },
    60,
  );
}
