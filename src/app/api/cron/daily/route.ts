import { getBot } from "@/bot/bot";
import { sendDeadlineReminders } from "@/bot/notify";
import { db, must } from "@/lib/db/client";
import { isCronRequest } from "@/lib/secret";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

/**
 * Daily at 03:00 UTC (08:00 Tashkent), see vercel.json:
 * 1. maintenance: stale records -> needs_check, past deadlines of yearly programmes, archive old one-offs;
 * 2. deadline reminders 30/14/7/3/1 days before.
 * Also keeps the Supabase Free project from pausing.
 */
export async function GET(req: Request) {
  if (!isCronRequest(req)) return new Response("Unauthorized", { status: 401 });
  const maintenance = must(await db().rpc("run_daily_maintenance"));
  const reminders = process.env.TELEGRAM_BOT_TOKEN ? await sendDeadlineReminders(getBot().api) : "TELEGRAM_BOT_TOKEN not set";
  return Response.json({ maintenance, reminders });
}
