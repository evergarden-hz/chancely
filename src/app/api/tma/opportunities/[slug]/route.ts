import { matchOpportunity } from "@/lib/matching";
import { getPublicBySlug } from "@/lib/opportunities";
import { matchProfileOf } from "@/lib/profile";
import { toDetail } from "@/lib/tma/present";
import { fail, json, withTmaUser } from "@/lib/tma/route";
import { savedFor } from "@/lib/tracker";

export const runtime = "nodejs";

export async function GET(req: Request, ctx: { params: Promise<{ slug: string }> }) {
  return withTmaUser(req, async (user) => {
    const { slug } = await ctx.params;
    if (!/^[a-z0-9-]{1,120}$/.test(slug)) return fail("notFound", 404);
    const o = await getPublicBySlug(slug);
    if (!o) return fail("notFound", 404);
    const profile = matchProfileOf(user);
    const s = await savedFor(user.id, o.id);
    return json({
      item: toDetail(o, user.language, profile ? matchOpportunity(o, profile) : null, s ? { status: s.status, remind: s.remind, result: s.result, notes: s.notes } : null),
    });
  });
}
