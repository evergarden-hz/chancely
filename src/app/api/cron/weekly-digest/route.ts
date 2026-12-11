import { getBot } from "@/bot/bot";
import { sendWeeklyDigest } from "@/bot/notify";
import { isCronRequest } from "@/lib/secret";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

/** Mondays at 04:00 UTC (09:00 Tashkent), see vercel.json. */
export async function GET(req: Request) {
  if (!isCronRequest(req)) return new Response("Unauthorized", { status: 401 });
  if (!process.env.TELEGRAM_BOT_TOKEN) return Response.json({ digest: "TELEGRAM_BOT_TOKEN not set" });
  return Response.json({ digest: await sendWeeklyDigest(getBot().api) });
}
