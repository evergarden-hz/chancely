import { z } from "zod";
import { setEnrollment, trajectoryFor, trajectoryList } from "@/lib/trajectories-view";
import { fail, json, readJson, withTmaUser } from "@/lib/tma/route";

export const runtime = "nodejs";

/** ?slug= gives one trajectory, otherwise the list. */
export async function GET(req: Request) {
  return withTmaUser(req, async (user) => {
    const slug = new URL(req.url).searchParams.get("slug");
    if (!slug) return json({ list: await trajectoryList(user.language, user.id) });
    const v = await trajectoryFor(slug, user.language, user);
    return v ? json({ trajectory: v }) : fail("notFound", 404);
  });
}

const Body = z.strictObject({ slug: z.string().max(60), on: z.boolean() });

export async function POST(req: Request) {
  return withTmaUser(
    req,
    async (user) => {
      const body = Body.safeParse(await readJson(req));
      if (!body.success || !(await setEnrollment(user.id, user.grade, body.data.slug, body.data.on))) return fail("invalid", 400);
      return json({ trajectory: await trajectoryFor(body.data.slug, user.language, user) });
    },
    30,
  );
}
