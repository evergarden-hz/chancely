import { prepareProofUploadFor } from "@/lib/portfolio-write";
import { allow } from "@/lib/rate-limit";
import { fail, json, readJson, withTmaUser } from "@/lib/tma/route";

export const runtime = "nodejs";

/** Step 1 of a proof upload: a one-time signed URL; the file goes straight to Supabase Storage. */
export async function POST(req: Request) {
  return withTmaUser(req, async (user) => {
    if (!(await allow(`upload:${user.id}`, 20, 600))) return fail("rate", 429);
    const res = await prepareProofUploadFor(user.id, await readJson(req));
    return "error" in res ? json(res, 400) : json(res);
  });
}
