import { readFile } from "node:fs/promises";
import path from "node:path";
import { InputFile, type Api } from "grammy";
import { translator } from "./i18n";
import { LOCALES } from "@/lib/constants";
import { botCommands } from "./bot";

export type BotSetupResult = {
  bot: string;
  webhook: string | undefined;
  webhookChanged: boolean;
  menuButton: string;
  pendingUpdates: number;
  avatar: string;
  lastError?: string;
};

/**
 * Points the bot at `site`: webhook <site>/api/telegram/webhook (with the secret), command menu
 * in every locale, and the menu button that opens the Mini App (<site>/tma).
 * Safe to repeat: the webhook is only re-set when its URL differs (or `force` is given).
 */
export async function configureBot(
  api: Api,
  site: string,
  secret: string,
  opts: { force?: boolean; dropPendingUpdates?: boolean } = {},
): Promise<BotSetupResult> {
  site = site.replace(/\/$/, "");
  if (!site.startsWith("https://")) throw new Error(`The site must be public HTTPS (got "${site}")`);
  if (!/^[A-Za-z0-9_-]{16,256}$/.test(secret)) throw new Error("TELEGRAM_WEBHOOK_SECRET must be 16-256 characters: letters, digits, _ and -");

  const me = await api.getMe();
  const webhook = `${site}/api/telegram/webhook`;
  const before = await api.getWebhookInfo();
  // Telegram never reveals the stored secret, so `force` re-sends it after the secret was changed.
  const updates = ["message", "callback_query", "pre_checkout_query"];
  const webhookChanged = opts.force || before.url !== webhook || !updates.every((u) => before.allowed_updates?.includes(u as never));
  if (webhookChanged) {
    await api.setWebhook(webhook, {
      secret_token: secret,
      allowed_updates: updates as ("message" | "callback_query" | "pre_checkout_query")[],
      drop_pending_updates: opts.dropPendingUpdates ?? false,
    });
  }
  await api.setMyCommands(botCommands("uz"));
  for (const l of LOCALES) await api.setMyCommands(botCommands(l), { language_code: l });
  // "What can this bot do?" (shown before /start) and the profile bio, in every locale.
  for (const l of [undefined, ...LOCALES]) {
    const t = translator(l ?? "uz");
    const lang = l ? { language_code: l } : {};
    await api.setMyDescription(t("bot.about"), lang);
    await api.setMyShortDescription(t("bot.aboutShort"), lang);
  }
  // Avatar only when the bot has none: Telegram adds a new photo on every upload.
  let avatar = "kept";
  try {
    const photos = await api.getUserProfilePhotos(me.id, { limit: 1 });
    if (photos.total_count === 0) {
      const jpg = await readFile(path.join(process.cwd(), "assets/bot-avatar.jpg"));
      await api.setMyProfilePhoto({ type: "static", photo: new InputFile(jpg, "avatar.jpg") });
      avatar = "set";
    }
  } catch (e) {
    avatar = `failed: ${e instanceof Error ? e.message : String(e)}`;
  }
  const menuButton = `${site}/tma`;
  await api.setChatMenuButton({ menu_button: { type: "web_app", text: "GoChance", web_app: { url: menuButton } } });

  const info = await api.getWebhookInfo();
  return {
    bot: `@${me.username}`,
    webhook: info.url,
    webhookChanged: Boolean(webhookChanged),
    menuButton,
    pendingUpdates: info.pending_update_count,
    avatar,
    ...(info.last_error_message ? { lastError: info.last_error_message } : {}),
  };
}
