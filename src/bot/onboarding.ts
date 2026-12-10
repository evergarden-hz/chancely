/**
 * Onboarding by buttons: language -> grade -> region -> subjects -> goals -> countries -> budget -> English.
 * Every answer is written to the users row right away, so the flow can be resumed or redone from /settings,
 * and multi-select keyboards are rebuilt from the saved profile.
 */
import { InlineKeyboard } from "grammy";
import { BRAND } from "../lib/brand";
import { BUDGET_PREFERENCES, ENGLISH_LEVELS, LOCALES, SUBJECTS, USER_GOALS, UZ_REGIONS } from "../lib/constants";
import { db } from "../lib/db/client";
import { countryName } from "../lib/format";
import { UserProfileUpdateSchema, type UserProfileUpdate } from "../lib/schemas";
import type { AppUser, Locale } from "../lib/types";
import type { BotContext } from "./context";
import { topCountries } from "./data";
import { esc, translator, type T } from "./i18n";

export const LANGUAGE_LABEL: Record<Locale, string> = { uz: "🇺🇿 Oʻzbekcha", ru: "🇷🇺 Русский", en: "🇬🇧 English" };
export const STEPS = ["grade", "region", "interests", "goals", "countries", "budget", "english"] as const;
export type Step = (typeof STEPS)[number];

export function languageKeyboard(prefix: string): InlineKeyboard {
  const kb = new InlineKeyboard();
  for (const l of LOCALES) kb.text(LANGUAGE_LABEL[l], `${prefix}${l}`).row();
  return kb;
}

const flag = (cc: string) => String.fromCodePoint(...[...cc].map((c) => 0x1f1e6 + c.charCodeAt(0) - 65));
const check = (on: boolean, label: string) => (on ? `✅ ${label}` : label);

function grid(kb: InlineKeyboard, buttons: [string, string][], perRow: number): InlineKeyboard {
  buttons.forEach(([label, data], i) => {
    kb.text(label, data);
    if ((i + 1) % perRow === 0) kb.row();
  });
  if (buttons.length % perRow !== 0) kb.row();
  return kb;
}

export async function stepView(step: Step, user: AppUser, t: T, locale: Locale): Promise<{ text: string; keyboard: InlineKeyboard }> {
  const n = STEPS.indexOf(step) + 1;
  const head = `<i>${esc(t("bot.step", { n, total: STEPS.length }))}</i>\n\n`;
  const kb = new InlineKeyboard();
  switch (step) {
    case "grade":
      grid(kb, [8, 9, 10, 11, 12].map((g) => [check(user.grade === g, t("catalog.gradeN", { grade: g })), `ob:g:${g}`]), 3);
      return { text: head + esc(t("bot.askGrade")), keyboard: kb };
    case "region":
      grid(kb, UZ_REGIONS.map((r) => [check(user.region === r, t(`region.${r}`)), `ob:r:${r}`]), 2);
      return { text: head + esc(t("bot.askRegion")), keyboard: kb };
    case "interests": {
      const items = SUBJECTS.map((s) => [s, t(`subject.${s}`)] as const).sort((a, b) => a[1].localeCompare(b[1], locale));
      grid(kb, items.map(([s, l]) => [check(user.interests.includes(s), l), `ob:i:${s}`]), 2);
      kb.text(t("bot.done"), "ob:i:done");
      return { text: head + esc(t("bot.askInterests")), keyboard: kb };
    }
    case "goals":
      grid(kb, USER_GOALS.map((g) => [check(user.goals.includes(g), t(`goal.${g}`)), `ob:o:${g}`]), 1);
      kb.text(t("bot.done"), "ob:o:done");
      return { text: head + esc(t("bot.askGoals")), keyboard: kb };
    case "countries": {
      const codes = [...new Set([...(await topCountries(18)), ...user.target_countries])];
      grid(kb, codes.map((c) => [check(user.target_countries.includes(c), `${flag(c)} ${countryName(c, locale)}`), `ob:c:${c}`]), 2);
      kb.text(check(user.target_countries.length === 0, t("bot.anyCountry")), "ob:c:any").row();
      kb.text(t("bot.done"), "ob:c:done");
      return { text: head + esc(t("bot.askCountries")), keyboard: kb };
    }
    case "budget":
      grid(kb, BUDGET_PREFERENCES.map((b) => [check(user.budget_preference === b && !!user.onboarding_completed_at, t(`budget.${b}`)), `ob:b:${b}`]), 1);
      return { text: head + esc(t("bot.askBudget")), keyboard: kb };
    case "english":
      grid(kb, ENGLISH_LEVELS.filter((e) => e !== "none").map((e) => [check(user.english_level === e, t(`english.${e}`)), `ob:e:${e}`]), 3);
      kb.text(t("english.none"), "ob:e:none").text(t("bot.englishUnknown"), "ob:e:x");
      return { text: head + esc(t("bot.askEnglish")), keyboard: kb };
  }
}

async function saveProfile(ctx: BotContext, patch: UserProfileUpdate): Promise<boolean> {
  const parsed = UserProfileUpdateSchema.safeParse(patch);
  if (!parsed.success) return false;
  const { error } = await db().from("users").update(parsed.data).eq("id", ctx.user.id);
  if (error) return false;
  Object.assign(ctx.user, parsed.data);
  return true;
}

async function show(ctx: BotContext, step: Step, edit: boolean) {
  const { text, keyboard } = await stepView(step, ctx.user, ctx.t, ctx.locale);
  if (edit) await ctx.editMessageText(text, { parse_mode: "HTML", reply_markup: keyboard }).catch(() => undefined);
  else await ctx.reply(text, { parse_mode: "HTML", reply_markup: keyboard });
}

async function refreshKeyboard(ctx: BotContext, step: Step) {
  const { keyboard } = await stepView(step, ctx.user, ctx.t, ctx.locale);
  await ctx.editMessageReplyMarkup({ reply_markup: keyboard }).catch(() => undefined);
}

export async function startOnboarding(ctx: BotContext) {
  await show(ctx, "grade", false);
}

/** Language chosen at /start: greet, then ask the first question. */
export async function onStartLanguage(ctx: BotContext, locale: Locale) {
  await saveProfile(ctx, { language: locale });
  ctx.locale = locale;
  ctx.t = translator(locale);
  const welcome = ctx.t("bot.welcome", { name: ctx.from?.first_name ?? "", brand: BRAND });
  await ctx.editMessageText(esc(welcome), { parse_mode: "HTML" }).catch(() => undefined);
  await startOnboarding(ctx);
}

/** Handles every "ob:<field>:<value>" button. Returns true when onboarding is finished. */
export async function onOnboardingButton(ctx: BotContext, field: string, value: string): Promise<boolean> {
  const t = ctx.t;
  const u = ctx.user;
  const toggle = <V extends string>(list: V[], v: V) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);

  switch (field) {
    case "g":
      if (await saveProfile(ctx, { grade: Number(value) })) await show(ctx, "region", true);
      return false;
    case "r":
      if (await saveProfile(ctx, { region: value as AppUser["region"] })) await show(ctx, "interests", true);
      return false;
    case "i":
      if (value === "done") {
        if (!u.interests.length) await ctx.answerCallbackQuery({ text: t("bot.pickAtLeastOne") });
        else await show(ctx, "goals", true);
      } else if ((SUBJECTS as readonly string[]).includes(value)) {
        await saveProfile(ctx, { interests: toggle(u.interests, value as AppUser["interests"][number]) });
        await refreshKeyboard(ctx, "interests");
      }
      return false;
    case "o":
      if (value === "done") {
        if (!u.goals.length) await ctx.answerCallbackQuery({ text: t("bot.pickAtLeastOne") });
        else await show(ctx, "countries", true);
      } else if ((USER_GOALS as readonly string[]).includes(value)) {
        await saveProfile(ctx, { goals: toggle(u.goals, value as AppUser["goals"][number]) });
        await refreshKeyboard(ctx, "goals");
      }
      return false;
    case "c":
      if (value === "done") await show(ctx, "budget", true);
      else if (value === "any") {
        await saveProfile(ctx, { target_countries: [] });
        await refreshKeyboard(ctx, "countries");
      } else if (/^[A-Z]{2}$/.test(value)) {
        await saveProfile(ctx, { target_countries: toggle(u.target_countries, value) });
        await refreshKeyboard(ctx, "countries");
      }
      return false;
    case "b":
      if (await saveProfile(ctx, { budget_preference: value as AppUser["budget_preference"] })) await show(ctx, "english", true);
      return false;
    case "e": {
      const ok = await saveProfile(ctx, { english_level: value === "x" ? null : (value as AppUser["english_level"]) });
      if (!ok) return false;
      if (!u.onboarding_completed_at) {
        const now = new Date().toISOString();
        await db().from("users").update({ onboarding_completed_at: now }).eq("id", u.id);
        u.onboarding_completed_at = now;
      }
      await ctx.editMessageReplyMarkup({ reply_markup: undefined }).catch(() => undefined);
      return true;
    }
  }
  return false;
}
