import { getBot } from "@/bot/bot";
import { secretEquals } from "@/lib/secret";

export const runtime = "nodejs";
export const maxDuration = 30;

/** Telegram webhook. Telegram sends the secret set in `npm run bot:setup` in this header. */
export async function POST(req: Request) {
  if (!secretEquals(req.headers.get("x-telegram-bot-api-secret-token"), process.env.TELEGRAM_WEBHOOK_SECRET)) {
    return new Response("Unauthorized", { status: 401 });
  }
  let update: unknown;
  try {
    update = await req.json();
  } catch {
    return new Response("Bad request", { status: 400 });
  }
  const bot = getBot();
  if (!bot.isInited()) await bot.init();
  try {
    await bot.handleUpdate(update as Parameters<typeof bot.handleUpdate>[0]);
  } catch (e) {
    // Answer 200 anyway: otherwise Telegram re-sends the same update again and again.
    console.error("webhook update failed", e);
  }
  return new Response("ok");
}
