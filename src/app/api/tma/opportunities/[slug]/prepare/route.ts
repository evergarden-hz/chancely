import { getPublicBySlug } from "@/lib/opportunities";
import { prepareView } from "@/lib/prepare-view";
import { fail, json, withTmaUser } from "@/lib/tma/route";
import { tr } from "@/lib/types";

export const runtime = "nodejs";

/** "Prepare the application" for the Mini App: the same view the site renders. */
export async function GET(req: Request, ctx: { params: Promise<{ slug: string }> }) {
  return withTmaUser(req, async (user) => {
    const { slug } = await ctx.params;
    if (!/^[a-z0-9-]{1,120}$/.test(slug)) return fail("notFound", 404);
    const o = await getPublicBySlug(slug);
    if (!o) return fail("notFound", 404);
    const view = await prepareView(user.id, o, user.language);
    return json({ ...view, title: tr(o.title, user.language), applyUrl: o.application_url ?? o.official_url });
  });
}
