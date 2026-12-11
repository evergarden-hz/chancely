import { z } from "zod";
import { achievementsOf } from "@/lib/portfolio";
import { deleteAchievementFor, saveAchievementFor } from "@/lib/portfolio-write";
import { toAchievement } from "@/lib/tma/present";
import { fail, json, readJson, withTmaUser } from "@/lib/tma/route";

export const runtime = "nodejs";

export async function GET(req: Request) {
  return withTmaUser(req, async (user) => {
    const items = await achievementsOf(user.id);
    return json({ items: items.map((a) => toAchievement(a, user.language)) });
  });
}

const s = (v: unknown) => (typeof v === "string" ? v.trim() || null : null);

/** Add an achievement. The proof file, if any, was uploaded beforehand via /api/tma/portfolio/upload. */
export async function POST(req: Request) {
  return withTmaUser(
    req,
    async (user) => {
      const b = (await readJson(req)) as Record<string, unknown> | null;
      if (!b || typeof b !== "object") return fail("invalid", 400);
      const res = await saveAchievementFor(user.id, {
        fields: {
          title: b.title,
          type: b.type,
          level: s(b.level),
          date: s(b.date),
          result: s(b.result),
          description: s(b.description),
          opportunity_id: null,
        },
        proofPath: s(b.proof_path),
        proofName: s(b.proof_name),
      });
      if ("error" in res) return json({ error: res.error }, res.error === "generic" ? 500 : 400);
      return json({ ok: true });
    },
    60,
  );
}

export async function DELETE(req: Request) {
  return withTmaUser(
    req,
    async (user) => {
      const id = new URL(req.url).searchParams.get("id");
      if (!z.uuid().safeParse(id).success) return fail("invalid", 400);
      return (await deleteAchievementFor(user.id, id!)) ? json({ ok: true }) : fail("notFound", 404);
    },
    60,
  );
}
