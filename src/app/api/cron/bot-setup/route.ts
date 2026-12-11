import { getBot } from "@/bot/bot";
import { configureBot } from "@/bot/setup";
import { isCronRequest } from "@/lib/secret";
import { siteUrl } from "@/lib/site";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 30;

/**
 * Daily at 02:00 UTC, see vercel.json; also run it by hand after a move or a domain change:
 * Vercel -> Settings -> Cron Jobs -> Run next to /api/cron/bot-setup.
 * Points the Telegram webhook and the Mini App menu button at NEXT_PUBLIC_SITE_URL, so the bot
 * follows the site without running `npm run bot:setup` on a computer.
 * Not called by the GitHub Actions workflow: only one host may own the webhook.
 */
export async function GET(req: Request) {
  if (!isCronRequest(req)) return new Response("Unauthorized", { status: 401 });
  const secret = process.env.TELEGRAM_WEBHOOK_SECRET;
  if (!process.env.TELEGRAM_BOT_TOKEN || !secret) {
    return Response.json({ error: "Set TELEGRAM_BOT_TOKEN and TELEGRAM_WEBHOOK_SECRET" }, { status: 500 });
  }
  if (!process.env.NEXT_PUBLIC_SITE_URL) {
    return Response.json({ error: "Set NEXT_PUBLIC_SITE_URL to the site address" }, { status: 500 });
  }
  const force = new URL(req.url).searchParams.get("force") === "1";
  try {
    return Response.json(await configureBot(getBot().api, siteUrl(), secret, { force }));
  } catch (e) {
    return Response.json({ error: e instanceof Error ? e.message : String(e) }, { status: 500 });
  }
}
