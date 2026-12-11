import { changeExamPlan, ExamPlanInput, examsFor } from "@/lib/exams-view";
import { todayInTashkent } from "@/lib/schemas/common";
import { fail, json, readJson, withTmaUser } from "@/lib/tma/route";

export const runtime = "nodejs";

/** Exam calendar for the Mini App: the same cards the site shows. */
export async function GET(req: Request) {
  return withTmaUser(req, async (user) => json({ ...(await examsFor(user.id, user.language)), today: todayInTashkent() }));
}

/** { action: plan | registered | remove, test, ... } — see ExamPlanInput. */
export async function POST(req: Request) {
  return withTmaUser(
    req,
    async (user) => {
      const body = ExamPlanInput.safeParse(await readJson(req));
      if (!body.success || !(await changeExamPlan(user.id, body.data))) return fail("invalid", 400);
      return json({ ...(await examsFor(user.id, user.language)), today: todayInTashkent() });
    },
    60,
  );
}
