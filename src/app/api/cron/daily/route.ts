import { getBot } from "@/bot/bot";
import { sendDeadlineReminders, sendExamReminders, sendNewOpportunityAlerts, sendPlanReminders, sendTrackerReminders } from "@/bot/notify";
import { db, must } from "@/lib/db/client";
import { isCronRequest } from "@/lib/secret";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

/**
 * Daily at 03:00 UTC (08:00 Tashkent), see vercel.json:
 * 1. maintenance: stale records -> needs_check, past deadlines of yearly programmes, archive old one-offs;
 * 2. deadline reminders 30/14/7/3/1 days before;
 * 3. tracker reminders: interview tomorrow, results today;
 * 4. plan steps due today + overdue ones moved ahead (one message per user);
 * 5. exams: registration closes in 7 days / tomorrow, the exam is tomorrow;
 * 6. GoChance Pro: new matching programmes from the last two days.
 * Also keeps the Supabase Free project from pausing.
 */
export async function GET(req: Request) {
  if (!isCronRequest(req)) return new Response("Unauthorized", { status: 401 });
  const maintenance = must(await db().rpc("run_daily_maintenance"));
  if (!process.env.TELEGRAM_BOT_TOKEN) return Response.json({ maintenance, reminders: "TELEGRAM_BOT_TOKEN not set" });
  const api = getBot().api;
  const reminders = await sendDeadlineReminders(api);
  const tracker = await sendTrackerReminders(api);
  const plan = await sendPlanReminders(api);
  const exams = await sendExamReminders(api);
  const alerts = await sendNewOpportunityAlerts(api);
  return Response.json({ maintenance, reminders, tracker, plan, exams, alerts });
}
