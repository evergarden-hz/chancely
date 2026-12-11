/**
 * Runs the bot on your computer with long polling: no public URL or webhook needed.
 *
 *   npm run bot:dev
 *
 * Telegram delivers updates either to a webhook or to polling, never both. If the bot already
 * has a webhook (deployed on Vercel), this script stops unless you add --force; afterwards run
 * `npm run bot:setup` again to give the updates back to Vercel.
 */
import { createBot } from "../src/bot/bot";

try {
  process.loadEnvFile?.();
} catch {
  /* no .env */
}

const token = process.env.TELEGRAM_BOT_TOKEN;
if (!token) throw new Error("TELEGRAM_BOT_TOKEN is not set (.env)");

const bot = createBot(token, { apiRoot: process.env.TELEGRAM_API_ROOT || undefined });
const hook = await bot.api.getWebhookInfo();
if (hook.url && !process.argv.includes("--force")) {
  console.error(`The bot has a webhook (${hook.url}). Polling would take updates away from it.\nRun with --force (npm run bot:dev -- --force), then npm run bot:setup to restore the webhook.`);
  process.exit(1);
}
await bot.api.deleteWebhook();
process.once("SIGINT", () => bot.stop());
process.once("SIGTERM", () => bot.stop());
await bot.start({ allowed_updates: ["message", "callback_query"], onStart: (me) => console.log(`@${me.username} is running (polling). Ctrl+C to stop.`) });
