import { Bot, GrammyError, InlineKeyboard, lazySession } from "grammy";
import { deleteUserAndData } from "../lib/account";

import { listPublic } from "../lib/opportunities";
import { allow } from "../lib/rate-limit";
import type { Locale } from "../lib/types";
import { localeFromTelegram, upsertTelegramUser, userByTelegramId } from "../lib/users";
import { createBotLoginToken, BOT_LOGIN_MINUTES } from "../lib/auth/bot-login";
import { db } from "../lib/db/client";
import { siteUrl } from "../lib/site";
import { cardKeyboard, cardText, detailsKeyboard, detailsText, listMessage, miniAppUrl, publicUrl } from "./cards";
import type { BotContext, SessionData } from "./context";
import { dismiss, picksFor, publicById, savedList, savedMap, toggleRemind, toggleSave } from "./data";
import { esc, translator } from "./i18n";
import { sendTestReminders } from "./notify";
import { LANGUAGE_LABEL, languageKeyboard, onOnboardingButton, onStartLanguage, startOnboarding } from "./onboarding";
import { postgresStorage } from "./storage";
import { formatDate } from "../lib/format";
import { FREE_PLAN_LIMIT, isPro, parsePayPayload, payPayload, PRICES, seasonEnd, type Product } from "../lib/pro";
import { applyStarPayment } from "../lib/pro-store";

const PAGE = 5;

export function createBot(token: string, opts: { apiRoot?: string } = {}): Bot<BotContext> {
  const bot = new Bot<BotContext>(token, { client: opts.apiRoot ? { apiRoot: opts.apiRoot } : undefined });

  // Private chats only (the bot has nothing to say in groups).
  bot.drop((ctx) => ctx.chat?.type !== undefined && ctx.chat.type !== "private");

  // Rate limit per Telegram user (spec §9).
  bot.use(async (ctx, next) => {
    if (!ctx.from) return;
    if (!(await allow(`bot:${ctx.from.id}`, 40, 60))) {
      const t = translator(localeFromTelegram(ctx.from.language_code));
      if (ctx.callbackQuery) await ctx.answerCallbackQuery({ text: t("bot.rateLimited") }).catch(() => undefined);
      return;
    }
    await next();
  });

  // Load (or create) the user; a returning user who had blocked the bot is active again.
  bot.use(async (ctx, next) => {
    const from = ctx.from!;
    let user = await userByTelegramId(from.id);
    if (!user) user = await upsertTelegramUser({ id: from.id, first_name: from.first_name ?? null, username: from.username ?? null }, localeFromTelegram(from.language_code));
    else if (user.bot_blocked_at) {
      await db().from("users").update({ bot_blocked_at: null }).eq("id", user.id);
      user.bot_blocked_at = null;
    }
    ctx.user = user;
    ctx.locale = user.language;
    ctx.t = translator(user.language);
    await next();
  });

  bot.use(lazySession<SessionData, BotContext>({ initial: () => ({}), storage: postgresStorage }));

  // ---------- commands ----------
  bot.command("start", async (ctx) => {
    if (ctx.match.trim() === "login") return sendLoginLink(ctx);
    if (ctx.match.trim() === "pro") return showPro(ctx);
    await ctx.reply(esc(ctx.t("bot.chooseLanguage")), { parse_mode: "HTML", reply_markup: languageKeyboard("lang:") });
  });

  bot.command("login", sendLoginLink);

  bot.command("help", (ctx) => ctx.reply(ctx.t("bot.help")));

  // ---------- GoChance Pro (Telegram Stars) ----------
  bot.command("pro", showPro);
  bot.command("paysupport", (ctx) => ctx.reply(ctx.t("bot.proSupport")));

  bot.callbackQuery(/^pay:(month|season|essay_review|mock_interview)$/, async (ctx) => {
    const product = ctx.match[1] as Product;
    await ctx.answerCallbackQuery();
    const title = ctx.t(`bot.payTitle_${product}`);
    await ctx.replyWithInvoice(title, ctx.t(`bot.payText_${product}`), payPayload(product, ctx.user.id), "XTR", [{ label: title, amount: PRICES[product] }]);
  });

  bot.on("pre_checkout_query", async (ctx) => {
    const q = ctx.preCheckoutQuery;
    const p = parsePayPayload(q.invoice_payload);
    const ok = !!p && p.userId === ctx.user.id && q.currency === "XTR" && q.total_amount === PRICES[p.product];
    await ctx.answerPreCheckoutQuery(ok, ok ? undefined : { error_message: ctx.t("bot.proCheckoutError") });
  });

  bot.on("message:successful_payment", async (ctx) => {
    const pay = ctx.message.successful_payment;
    const p = parsePayPayload(pay.invoice_payload);
    if (!p || pay.currency !== "XTR") return;
    const r = await applyStarPayment({ userId: p.userId, telegramId: ctx.from.id, product: p.product, stars: pay.total_amount, chargeId: pay.telegram_payment_charge_id });
    if (r.proUntil) {
      ctx.user.pro_until = r.proUntil.toISOString();
      const chat = proChatUrl();
      await ctx.reply(
        [ctx.t("bot.proThanks", { date: formatDate(r.proUntil.toISOString().slice(0, 10), ctx.locale) }), chat ? ctx.t("bot.proChat", { url: chat }) : ""].filter(Boolean).join("\n\n"),
      );
    } else {
      await ctx.reply(ctx.t("bot.oneOffThanks"));
      if (!r.duplicate) await notifyAdminsOfPurchase(ctx, p.product, pay.total_amount);
    }
  });

  bot.command("picks", async (ctx) => {
    if (!ctx.user.grade) return void (await ctx.reply(ctx.t("bot.needStart")));
    await sendPicks(ctx);
  });

  bot.command("search", async (ctx) => {
    const q = ctx.match.trim();
    if (!q) return void (await ctx.reply(ctx.t("bot.searchPrompt")));
    await search(ctx, q, 1, false);
  });

  bot.command("saved", async (ctx) => {
    const items = await savedList(ctx.user.id);
    if (!items.length) return void (await ctx.reply(ctx.t("bot.savedEmpty")));
    const saved = await savedMap(ctx.user.id);
    items.sort((a, b) => (a.days_left ?? 9999) - (b.days_left ?? 9999));
    const shown = items.slice(0, 20);
    const { text, keyboard } = listMessage(shown, ctx.t, ctx.locale, `<b>${esc(ctx.t("bot.savedTitle", { count: items.length }))}</b>`);
    // Mark the status of each item in the list.
    const withStatus = text
      .split("\n")
      .map((line) => {
        const m = /^<b>(\d+)\.<\/b>/.exec(line);
        const o = m ? shown[Number(m[1]) - 1] : undefined;
        const s = o ? saved.get(o.id) : undefined;
        return s ? `${line} · ${esc(ctx.t(`status.${s.status}`))}${s.remind ? " 🔔" : ""}` : line;
      })
      .join("\n");
    const app = miniAppUrl("/saved");
    if (app) keyboard.row().webApp(ctx.t("tma.openTracker"), app);
    await ctx.reply(withStatus, { parse_mode: "HTML", reply_markup: keyboard, link_preview_options: { is_disabled: true } });
  });

  bot.command("settings", (ctx) => showSettings(ctx, false));

  bot.command("test_reminder", async (ctx) => {
    if (ctx.user.role !== "admin") return void (await ctx.reply(ctx.t("bot.adminOnly")));
    const sent = await sendTestReminders(bot.api, ctx.user);
    if (!sent) await ctx.reply(ctx.t("bot.testReminderNone"));
  });

  // ---------- buttons ----------
  bot.callbackQuery(/^lang:(uz|ru|en)$/, async (ctx) => {
    await onStartLanguage(ctx, ctx.match[1] as Locale);
    await ctx.answerCallbackQuery().catch(() => undefined);
  });

  bot.callbackQuery(/^ob:([a-z]):([A-Za-z0-9_]+)$/, async (ctx) => {
    const finished = await onOnboardingButton(ctx, ctx.match[1]!, ctx.match[2]!);
    await ctx.answerCallbackQuery().catch(() => undefined);
    if (finished) {
      await ctx.reply(ctx.t("bot.profileSaved"));
      await sendPicks(ctx);
    }
  });

  bot.callbackQuery(/^m:([0-9a-f-]{36})$/, async (ctx) => {
    const o = await publicById(ctx.match[1]!);
    if (!o) return void (await ctx.answerCallbackQuery({ text: ctx.t("bot.notFound") }));
    const saved = (await savedMap(ctx.user.id)).get(o.id) ?? null;
    await ctx.reply(detailsText(o, ctx.t, ctx.locale), {
      parse_mode: "HTML",
      reply_markup: detailsKeyboard(o, ctx.t, ctx.locale, saved),
      link_preview_options: { is_disabled: true },
    });
    await ctx.answerCallbackQuery();
  });

  // Recommendation card: save toggle / not interested.
  bot.callbackQuery(/^c:([sn]):([0-9a-f-]{36})$/, async (ctx) => {
    const o = await publicById(ctx.match[2]!);
    if (!o) return void (await ctx.answerCallbackQuery({ text: ctx.t("bot.notFound") }));
    if (ctx.match[1] === "n") {
      await dismiss(ctx.user.id, o.id);
      await ctx.deleteMessage().catch(() => ctx.editMessageReplyMarkup({ reply_markup: undefined }).catch(() => undefined));
      return void (await ctx.answerCallbackQuery({ text: ctx.t("bot.dismissedToast") }));
    }
    const saved = await toggleSave(ctx.user.id, o.id);
    await ctx.editMessageReplyMarkup({ reply_markup: cardKeyboard(o, ctx.t, saved) }).catch(() => undefined);
    await ctx.answerCallbackQuery({ text: ctx.t(saved ? "bot.savedToast" : "bot.unsavedToast") });
  });

  // Details view: save toggle / reminders toggle.
  bot.callbackQuery(/^d:([sr]):([0-9a-f-]{36})$/, async (ctx) => {
    const o = await publicById(ctx.match[2]!);
    if (!o) return void (await ctx.answerCallbackQuery({ text: ctx.t("bot.notFound") }));
    let toast: string;
    if (ctx.match[1] === "s") toast = ctx.t((await toggleSave(ctx.user.id, o.id)) ? "bot.savedToast" : "bot.unsavedToast");
    else {
      const on = await toggleRemind(ctx.user.id, o.id);
      toast = on === null ? ctx.t("bot.unsavedToast") : ctx.t(on ? "bot.remindOnToast" : "bot.remindOffToast");
    }
    const saved = (await savedMap(ctx.user.id)).get(o.id) ?? null;
    await ctx.editMessageReplyMarkup({ reply_markup: detailsKeyboard(o, ctx.t, ctx.locale, saved) }).catch(() => undefined);
    await ctx.answerCallbackQuery({ text: toast });
  });

  // Search paging.
  bot.callbackQuery(/^p:(\d{1,3})$/, async (ctx) => {
    await ctx.answerCallbackQuery();
    await ctx.editMessageReplyMarkup().catch(() => undefined);
    await sendPicks(ctx, Number(ctx.match[1]));
  });

  bot.callbackQuery(/^q:(\d{1,3})$/, async (ctx) => {
    const q = (await ctx.session).q;
    await ctx.answerCallbackQuery();
    if (q) await search(ctx, q, Number(ctx.match[1]), true);
  });

  // Settings.
  bot.callbackQuery(/^set:(notif|digest|lang|profile|del|delyes|cancel)$/, async (ctx) => {
    const action = ctx.match[1];
    await ctx.answerCallbackQuery();
    if (action === "notif" || action === "digest") {
      const patch = action === "notif" ? { notifications_enabled: !ctx.user.notifications_enabled } : { digest_frequency: ctx.user.digest_frequency === "weekly" ? "off" : "weekly" };
      await db().from("users").update(patch).eq("id", ctx.user.id);
      Object.assign(ctx.user, patch);
      return showSettings(ctx, true);
    }
    if (action === "lang") return void (await ctx.editMessageReplyMarkup({ reply_markup: languageKeyboard("setlang:") }).catch(() => undefined));
    if (action === "profile") {
      await ctx.editMessageReplyMarkup({ reply_markup: undefined }).catch(() => undefined);
      return startOnboarding(ctx);
    }
    if (action === "del") {
      const kb = new InlineKeyboard().text(ctx.t("bot.deleteYes"), "set:delyes").text(ctx.t("bot.cancel"), "set:cancel");
      return void (await ctx.editMessageText(ctx.t("bot.deleteConfirm"), { reply_markup: kb }).catch(() => undefined));
    }
    if (action === "delyes") {
      if (!(await allow(`delete:${ctx.user.id}`, 5, 600))) return;
      const t = ctx.t;
      if (await deleteUserAndData(ctx.user.id)) {
        await db().from("bot_sessions").delete().eq("key", String(ctx.chat?.id));
        await ctx.editMessageText(t("bot.deleted")).catch(() => undefined);
      }
      return;
    }
    return showSettings(ctx, true);
  });

  bot.callbackQuery(/^setlang:(uz|ru|en)$/, async (ctx) => {
    const locale = ctx.match[1] as Locale;
    await db().from("users").update({ language: locale }).eq("id", ctx.user.id);
    ctx.user.language = locale;
    ctx.locale = locale;
    ctx.t = translator(locale);
    await ctx.answerCallbackQuery();
    await showSettings(ctx, true);
  });

  // Any other text is a search query.
  bot.on("message:text", async (ctx) => {
    const text = ctx.message.text.trim();
    if (text.startsWith("/")) return void (await ctx.reply(ctx.t("bot.fallback")));
    await search(ctx, text.slice(0, 100), 1, false);
  });

  bot.on("callback_query:data", (ctx) => ctx.answerCallbackQuery());

  bot.catch((err) => {
    const e = err.error;
    console.error("bot error", err.ctx.update.update_id, e instanceof GrammyError ? `${e.error_code} ${e.description}` : e);
  });

  return bot;
}

const PICKS = 5;

/** Picks from `offset`: "More picks" pages on to the next five instead of repeating the first ones. */
async function sendPicks(ctx: BotContext, offset = 0) {
  const all = await picksFor(ctx.user, offset + PICKS + 1);
  const picks = all.slice(offset, offset + PICKS);
  if (!picks.length) return void (await ctx.reply(ctx.t(offset ? "bot.picksEnd" : "bot.noPicks")));
  for (const o of picks) {
    await ctx.reply(cardText(o, ctx.t, ctx.locale, o.match), { parse_mode: "HTML", reply_markup: cardKeyboard(o, ctx.t, false), link_preview_options: { is_disabled: true } });
  }
  if (all.length > offset + PICKS) {
    await ctx.reply(ctx.t("bot.morePicks"), { reply_markup: new InlineKeyboard().text(ctx.t("bot.morePicksBtn"), `p:${offset + PICKS}`) });
  } else await ctx.reply(ctx.t("bot.picksEnd"));
}

async function search(ctx: BotContext, q: string, page: number, edit: boolean) {
  const results = await listPublic({ q });
  if (!results.length) return void (await ctx.reply(ctx.t("bot.searchEmpty", { q })));
  (await ctx.session).q = q;
  const pages = Math.ceil(results.length / PAGE);
  const p = Math.min(Math.max(page, 1), pages);
  const slice = results.slice((p - 1) * PAGE, p * PAGE);
  const { text, keyboard } = listMessage(slice, ctx.t, ctx.locale, esc(ctx.t("bot.searchResults", { q, count: results.length })), (p - 1) * PAGE);
  if (pages > 1) {
    keyboard.row();
    if (p > 1) keyboard.text("◀️", `q:${p - 1}`);
    keyboard.text(`${p}/${pages}`, `q:${p}`);
    if (p < pages) keyboard.text("▶️", `q:${p + 1}`);
  }
  const opts = { parse_mode: "HTML" as const, reply_markup: keyboard, link_preview_options: { is_disabled: true } };
  if (edit) await ctx.editMessageText(text, opts).catch(() => undefined);
  else await ctx.reply(text, opts);
}

/** "Log in via the bot" on the site: a one-tap, short-lived login link (/api/auth/bot). */
async function showPro(ctx: BotContext) {
  const t = ctx.t;
  const day = (d: string | Date) => formatDate((typeof d === "string" ? d : d.toISOString()).slice(0, 10), ctx.locale);
  const pro = isPro(ctx.user);
  const chat = proChatUrl();
  const status = pro ? [t("bot.proActive", { date: day(ctx.user.pro_until!) }), chat ? t("bot.proChat", { url: chat }) : ""].filter(Boolean).join("\n") : t("bot.proFree");
  const kb = new InlineKeyboard()
    .text(t("bot.proBtnMonth", { n: PRICES.month }), "pay:month")
    .row()
    .text(t("bot.proBtnSeason", { n: PRICES.season, date: day(seasonEnd()) }), "pay:season")
    .row()
    .text(t("bot.btn_essay_review", { n: PRICES.essay_review }), "pay:essay_review")
    .row()
    .text(t("bot.btn_mock_interview", { n: PRICES.mock_interview }), "pay:mock_interview");
  await ctx.reply(`${t("bot.proAbout", { n: FREE_PLAN_LIMIT, url: `${siteUrl()}/${ctx.locale}/essays` })}\n\n${status}`, { reply_markup: kb, link_preview_options: { is_disabled: true } });
}

const proChatUrl = () => (process.env.PRO_CHAT_URL?.startsWith("https://t.me/") ? process.env.PRO_CHAT_URL : null);

/** One-off purchase: tell the admins who to contact (they arrange it in Telegram). */
async function notifyAdminsOfPurchase(ctx: BotContext, product: Product, stars: number) {
  const who = ctx.from!.username ? `@${ctx.from!.username}` : `tg://user?id=${ctx.from!.id}`;
  const text = `💫 ${product === "essay_review" ? "Essay review" : "Mock interview"} — ${stars} ⭐\n${ctx.from!.first_name ?? ""} ${who} (id ${ctx.from!.id})`;
  for (const id of (process.env.ADMIN_TELEGRAM_IDS ?? "").split(",").map((x) => Number(x.trim())).filter((n) => Number.isSafeInteger(n) && n > 0)) {
    await ctx.api.sendMessage(id, text).catch(() => undefined);
  }
}

async function sendLoginLink(ctx: BotContext) {
  const url = publicUrl(`${siteUrl()}/api/auth/bot?t=${await createBotLoginToken(ctx.user.id)}`);
  if (!url) return void (await ctx.reply(ctx.t("bot.loginUnavailable")));
  await ctx.reply(ctx.t("bot.loginText", { minutes: BOT_LOGIN_MINUTES }), {
    reply_markup: new InlineKeyboard().url(ctx.t("bot.loginButton"), url),
    link_preview_options: { is_disabled: true },
  });
}

async function showSettings(ctx: BotContext, edit: boolean) {
  const t = ctx.t;
  const u = ctx.user;
  const text = t("bot.settingsTitle", {
    grade: u.grade ? t("catalog.gradeN", { grade: u.grade }) : t("profile.notSet"),
    region: u.region ? t(`region.${u.region}`) : t("profile.notSet"),
    language: LANGUAGE_LABEL[u.language],
  });
  const kb = new InlineKeyboard()
    .text(t("bot.btnLanguage"), "set:lang").row()
    .text(t("bot.btnProfile"), "set:profile").row()
    .text(t("bot.btnNotifications", { on: String(u.notifications_enabled) }), "set:notif").row()
    .text(t("bot.btnDigest", { on: String(u.digest_frequency === "weekly") }), "set:digest").row()
    .text(t("bot.btnDelete"), "set:del");
  if (edit) await ctx.editMessageText(text, { reply_markup: kb }).catch(() => undefined);
  else await ctx.reply(text, { reply_markup: kb });
}


/** Commands shown in Telegram's menu, per language. */
export function botCommands(locale: Locale) {
  const t = translator(locale);
  return [
    { command: "picks", description: t("bot.cmdPicks") },
    { command: "search", description: t("bot.cmdSearch") },
    { command: "saved", description: t("bot.cmdSaved") },
    { command: "settings", description: t("bot.cmdSettings") },
    { command: "pro", description: t("bot.cmdPro") },
    { command: "start", description: t("bot.cmdStart") },
    { command: "help", description: t("bot.cmdHelp") },
  ];
}

let instance: Bot<BotContext> | undefined;
/** One bot per server instance (webhook route, cron routes). */
export function getBot(): Bot<BotContext> {
  if (!instance) {
    const token = process.env.TELEGRAM_BOT_TOKEN;
    if (!token) throw new Error("TELEGRAM_BOT_TOKEN is not set");
    instance = createBot(token, { apiRoot: process.env.TELEGRAM_API_ROOT || undefined });
  }
  return instance;
}
