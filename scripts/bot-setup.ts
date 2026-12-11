/**
 * Registers the bot with Telegram after a deploy:
 *   - webhook  -> <site>/api/telegram/webhook (with TELEGRAM_WEBHOOK_SECRET)
 *   - command menu in uz / ru / en
 *   - menu button that opens the Mini App (<site>/tma)
 *
 *   npm run bot:setup -- --env .env.production   (recommended: production values in a separate file)
 *   npm run bot:setup                            (values from .env)
 *   npm run bot:setup -- https://example.app     (override the site URL)
 *
 * Needs TELEGRAM_BOT_TOKEN, TELEGRAM_WEBHOOK_SECRET and NEXT_PUBLIC_SITE_URL (public https).
 */
import { Bot } from "grammy";
import { configureBot } from "../src/bot/setup";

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

const r = await configureBot(api, site, secret, { force: true, dropPendingUpdates: true });
console.log(`${r.bot}: webhook ${r.webhook}`);
console.log(`pending updates: ${r.pendingUpdates}${r.lastError ? `, last error: ${r.lastError}` : ""}`);
console.log(`Commands set; menu button opens ${r.menuButton}. Open the bot in Telegram and send /start.`);
