import { getBot } from "@/bot/bot";
import { sendWeeklyDigest } from "@/bot/notify";
import { checkExamSources } from "@/lib/exams-view";
import { isCronRequest } from "@/lib/secret";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

/**
 * Mondays at 04:00 UTC (09:00 Tashkent), see vercel.json: the weekly digest, and a check of the
 * official exam pages (a change in their dates puts the exam in the admin's "Exams" tab).
 */
export async function GET(req: Request) {
  if (!isCronRequest(req)) return new Response("Unauthorized", { status: 401 });
  const exams = await checkExamSources();
  if (!process.env.TELEGRAM_BOT_TOKEN) return Response.json({ exams, digest: "TELEGRAM_BOT_TOKEN not set" });
  return Response.json({ exams, digest: await sendWeeklyDigest(getBot().api) });
}
