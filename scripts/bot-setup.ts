/**
 * Registers the bot with Telegram after a deploy:
 *   - webhook  -> <site>/api/telegram/webhook (with TELEGRAM_WEBHOOK_SECRET)
 *   - command menu in uz / ru / en
 *   - menu button that opens the website inside Telegram (the Mini App replaces it in Stage 5)
 *
 *   npm run bot:setup -- --env .env.production   (recommended: production values in a separate file)
 *   npm run bot:setup                            (values from .env)
 *   npm run bot:setup -- https://example.app     (override the site URL)
 *
 * Needs TELEGRAM_BOT_TOKEN, TELEGRAM_WEBHOOK_SECRET and NEXT_PUBLIC_SITE_URL (public https).
 */
import { Bot } from "grammy";
import { botCommands } from "../src/bot/bot";
import { LOCALES } from "../src/lib/constants";

const args = process.argv.slice(2);
const envIdx = args.indexOf("--env");
const envFile = envIdx >= 0 ? args[envIdx + 1] : undefined;
if (envIdx >= 0) args.splice(envIdx, 2);
try {
  process.loadEnvFile(envFile ?? ".env");
} catch {
  if (envFile) throw new Error(`Cannot read ${envFile}`);
}

const token = process.env.TELEGRAM_BOT_TOKEN;
const secret = process.env.TELEGRAM_WEBHOOK_SECRET;
const site = (args[0] ?? process.env.NEXT_PUBLIC_SITE_URL ?? "").replace(/\/$/, "");

if (!token) throw new Error("TELEGRAM_BOT_TOKEN is not set (.env)");
if (!secret || !/^[A-Za-z0-9_-]{16,256}$/.test(secret)) throw new Error("TELEGRAM_WEBHOOK_SECRET must be 16-256 characters: letters, digits, _ and -");
if (!site.startsWith("https://")) throw new Error(`The site must be public HTTPS (got "${site}"). For local development use: npm run bot:dev`);

const api = new Bot(token, { client: process.env.TELEGRAM_API_ROOT ? { apiRoot: process.env.TELEGRAM_API_ROOT } : undefined }).api;

const me = await api.getMe();
await api.setWebhook(`${site}/api/telegram/webhook`, {
  secret_token: secret,
  allowed_updates: ["message", "callback_query"],
  drop_pending_updates: true,
});
await api.setMyCommands(botCommands("uz"));
for (const l of LOCALES) await api.setMyCommands(botCommands(l), { language_code: l });
await api.setChatMenuButton({ menu_button: { type: "web_app", text: "GoChance", web_app: { url: `${site}/uz` } } });

const info = await api.getWebhookInfo();
console.log(`@${me.username}: webhook ${info.url}`);
console.log(`pending updates: ${info.pending_update_count}${info.last_error_message ? `, last error: ${info.last_error_message}` : ""}`);
console.log("Commands and menu button set. Open the bot in Telegram and send /start.");
