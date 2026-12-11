import { changeStep, planFor, StepInput } from "@/lib/plan-view";
import { todayInTashkent } from "@/lib/schemas/common";
import { fail, json, readJson, withTmaUser } from "@/lib/tma/route";

export const runtime = "nodejs";

/** "My plan" for the Mini App: the same rows the site shows. */
export async function GET(req: Request) {
  return withTmaUser(req, async (user) => json({ ...(await planFor(user.id, user.language)), today: todayInTashkent() }));
}

/** { action: done | move | add | delete, ... } — see StepInput. */
export async function POST(req: Request) {
  return withTmaUser(
    req,
    async (user) => {
      const body = StepInput.safeParse(await readJson(req));
      if (!body.success || !(await changeStep(user.id, body.data))) return fail("invalid", 400);
      return json({ ...(await planFor(user.id, user.language)), today: todayInTashkent() });
    },
    60,
  );
}
