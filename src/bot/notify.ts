/**
 * Outgoing notifications: deadline reminders (daily cron) and the weekly digest.
 * Every message is first claimed in notification_log (unique per user + dedupe_key), so a
 * re-run of the cron never sends twice. Telegram allows ~30 messages/second; we send ~20.
 */
import { GrammyError, InlineKeyboard, type Api } from "grammy";
import { db, must } from "../lib/db/client";
import { formatDate } from "../lib/format";
import { listPublic } from "../lib/opportunities";
import { isoWeek, todayInTashkent } from "../lib/schemas/common";
import { trackerRemindersDue } from "../lib/deadline";
import { tr, type AppUser, type Locale, type PublicOpportunity } from "../lib/types";
import { publicUrl, sitePage } from "./cards";
import { picksFor, savedList, savedMap } from "./data";
import { esc, translator } from "./i18n";

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const GAP_MS = 50;

interface DueReminder {
  user_id: string;
  telegram_id: number | null;
  language: Locale;
  opportunity_id: string;
  slug: string;
  title: PublicOpportunity["title"];
  deadline: string;
  days_left: number;
  dedupe_key: string;
}

export function reminderText(locale: Locale, title: PublicOpportunity["title"], deadline: string, days: number): string {
  const t = translator(locale);
  return [`<b>${esc(t("bot.reminder", { days }))}</b>`, "", esc(tr(title, locale)), esc(t("bot.reminderDate", { date: formatDate(deadline, locale) }))].join("\n");
}

function reminderKeyboard(locale: Locale, opportunityId: string, slug: string, officialUrl?: string | null): InlineKeyboard {
  const t = translator(locale);
  const kb = new InlineKeyboard().text(t("bot.more"), `m:${opportunityId}`);
  const site = sitePage(locale, slug);
  if (site) kb.url(t("bot.openSite"), site);
  const official = publicUrl(officialUrl);
  if (official) kb.url(t("bot.official"), official);
  return kb;
}

type SendResult = "sent" | "blocked" | "failed";

/** Send with one retry on 429; 403 means the user blocked the bot. */
async function send(api: Api, chatId: number, text: string, keyboard?: InlineKeyboard): Promise<{ result: SendResult; error?: string }> {
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      await api.sendMessage(chatId, text, { parse_mode: "HTML", reply_markup: keyboard, link_preview_options: { is_disabled: true } });
      return { result: "sent" };
    } catch (e) {
      if (e instanceof GrammyError && e.error_code === 429 && attempt === 0) {
        await sleep(((e.parameters.retry_after ?? 1) + 1) * 1000);
        continue;
      }
      if (e instanceof GrammyError && e.error_code === 403) return { result: "blocked", error: e.description };
      return { result: "failed", error: e instanceof Error ? e.message : String(e) };
    }
  }
  return { result: "failed", error: "rate limited" };
}

async function claim(userId: string, opportunityId: string | null, kind: string, dedupeKey: string): Promise<number | null> {
  const { data, error } = await db()
    .from("notification_log")
    .insert({ user_id: userId, opportunity_id: opportunityId, kind, dedupe_key: dedupeKey })
    .select("id")
    .single();
  if (error) return null; // unique violation: already sent by an earlier run
  return data.id as number;
}

async function settle(logId: number, userId: string, r: { result: SendResult; error?: string }) {
  if (r.result === "sent") return;
  await db().from("notification_log").update({ status: "failed", error: (r.error ?? "").slice(0, 500) }).eq("id", logId);
  if (r.result === "blocked") await db().from("users").update({ bot_blocked_at: new Date().toISOString() }).eq("id", userId);
}

/** Daily: reminders 30/14/7/3/1 days before the deadline (see public.due_deadline_reminders). */
export async function sendDeadlineReminders(api: Api, today = todayInTashkent()) {
  const due = must(await db().rpc("due_deadline_reminders", { p_today: today, p_limit: 500 })) as DueReminder[];
  const official = new Map(
    (must(await db().from("opportunities").select("id, official_url, application_url").in("id", [...new Set(due.map((d) => d.opportunity_id))])) as {
      id: string;
      official_url: string;
      application_url: string | null;
    }[]).map((o) => [o.id, o.application_url ?? o.official_url]),
  );
  const stats = { due: due.length, sent: 0, failed: 0, blocked: 0, skipped: 0 };
  for (const d of due) {
    // Google/email-only users have no Telegram chat to write to.
    if (d.telegram_id === null) {
      stats.skipped++;
      continue;
    }
    const logId = await claim(d.user_id, d.opportunity_id, "deadline", d.dedupe_key);
    if (logId === null) {
      stats.skipped++;
      continue;
    }
    const r = await send(api, d.telegram_id, reminderText(d.language, d.title, d.deadline, d.days_left), reminderKeyboard(d.language, d.opportunity_id, d.slug, official.get(d.opportunity_id)));
    await settle(logId, d.user_id, r);
    stats[r.result]++;
    await sleep(GAP_MS);
  }
  return stats;
}

interface TrackerRow {
  id: string;
  user_id: string;
  opportunity_id: string;
  interview_on: string | null;
  results_on: string | null;
}

function trackerText(locale: Locale, kind: "interview" | "results", title: PublicOpportunity["title"], date: string): string {
  const t = translator(locale);
  const lines = kind === "interview"
    ? [`<b>${esc(t("bot.interviewSoon"))}</b>`, "", esc(tr(title, locale)), esc(t("bot.interviewDate", { date: formatDate(date, locale) }))]
    : [`<b>${esc(t("bot.resultsToday"))}</b>`, "", esc(tr(title, locale)), esc(t("bot.resultsHint"))];
  return lines.join("\n");
}

/** Daily: interview tomorrow / results today, from the dates the user put in the tracker. Telegram only. */
export async function sendTrackerReminders(api: Api, today = todayInTashkent()) {
  const tomorrow = new Date(Date.parse(`${today}T00:00:00Z`) + 86_400_000).toISOString().slice(0, 10);
  const rows = must(
    await db()
      .from("saved_opportunities")
      .select("id, user_id, opportunity_id, interview_on, results_on")
      .is("outcome", null)
      .or(`interview_on.eq.${tomorrow},results_on.eq.${today}`)
      .limit(500),
  ) as TrackerRow[];
  const stats = { due: 0, sent: 0, failed: 0, blocked: 0, skipped: 0 };
  if (!rows.length) return stats;
  const users = new Map(
    (must(await db().from("users").select("id, telegram_id, language, notifications_enabled, bot_blocked_at").in("id", [...new Set(rows.map((r) => r.user_id))])) as Pick<
      AppUser,
      "id" | "telegram_id" | "language" | "notifications_enabled" | "bot_blocked_at"
    >[]).map((u) => [u.id, u]),
  );
  const opps = new Map(
    (must(await db().from("opportunities").select("id, slug, title, official_url, application_url").in("id", [...new Set(rows.map((r) => r.opportunity_id))])) as Pick<
      PublicOpportunity,
      "id" | "slug" | "title" | "official_url" | "application_url"
    >[]).map((o) => [o.id, o]),
  );
  for (const row of rows) {
    const u = users.get(row.user_id);
    const o = opps.get(row.opportunity_id);
    for (const d of trackerRemindersDue(row, today)) {
      stats.due++;
      // shortcut: email reminders for users without Telegram come with the email channel (plan, decision 5).
      if (!u || !o || u.telegram_id === null || !u.notifications_enabled || u.bot_blocked_at) {
        stats.skipped++;
        continue;
      }
      const logId = await claim(row.user_id, row.opportunity_id, d.kind, `${d.kind}:${row.id}:${d.date}`);
      if (logId === null) {
        stats.skipped++;
        continue;
      }
      const r = await send(api, u.telegram_id, trackerText(u.language, d.kind, o.title, d.date), reminderKeyboard(u.language, o.id, o.slug, o.application_url ?? o.official_url));
      await settle(logId, row.user_id, r);
      stats[r.result]++;
      await sleep(GAP_MS);
    }
  }
  return stats;
}

/** Admin test: send the reminder for each saved item with reminders on, now, without logging. */
export async function sendTestReminders(api: Api, user: AppUser): Promise<number> {
  if (user.telegram_id === null) return 0;
  const chatId = user.telegram_id;
  const saved = await savedMap(user.id);
  const items = (await savedList(user.id)).filter((o) => saved.get(o.id)?.remind && o.application_deadline);
  let n = 0;
  for (const o of items.slice(0, 5)) {
    const days = Math.max(o.days_left ?? 0, 0);
    const r = await send(api, chatId, reminderText(user.language, o.title, o.application_deadline!, days), reminderKeyboard(user.language, o.id, o.slug, o.application_url ?? o.official_url));
    if (r.result === "sent") n++;
  }
  return n;
}

/**
 * Weekly (Monday morning): up to 5 opportunities per user, new ones (added in the last 8 days)
 * first, then the best open matches. Users with nothing to show get no message.
 */
export async function sendWeeklyDigest(api: Api, today = todayInTashkent(), maxUsers = 1000) {
  const users = must(
    await db()
      .from("users")
      .select("*")
      .eq("digest_frequency", "weekly")
      .eq("notifications_enabled", true)
      .is("bot_blocked_at", null)
      .not("telegram_id", "is", null)
      .not("onboarding_completed_at", "is", null)
      .limit(maxUsers),
  ) as AppUser[];
  const pool = await listPublic({});
  const newSince = new Date(Date.parse(`${today}T00:00:00Z`) - 8 * 86_400_000).toISOString();
  const key = `digest:${isoWeek(today)}`;
  const stats = { users: users.length, sent: 0, failed: 0, blocked: 0, skipped: 0, empty: 0 };

  for (const u of users) {
    const picks = (await picksFor(u, 30, pool)).filter((o) => o.deadline_state === "open" || o.deadline_state === "closing_soon");
    const fresh = picks.filter((o) => o.created_at >= newSince);
    const items = [...fresh, ...picks.filter((o) => !fresh.includes(o))].slice(0, 5);
    if (!items.length) {
      stats.empty++;
      continue;
    }
    const logId = await claim(u.id, null, "digest", key);
    if (logId === null) {
      stats.skipped++;
      continue;
    }
    const t = translator(u.language);
    const kb = new InlineKeyboard();
    const lines = items.map((o, i) => {
      kb.text(String(i + 1), `m:${o.id}`);
      const deadline = o.application_deadline ? ` — ${formatDate(o.application_deadline, u.language)}` : "";
      return `<b>${i + 1}.</b> ${fresh.includes(o) ? `${t("bot.isNew")} ` : ""}${esc(tr(o.title, u.language))}${esc(deadline)} · ${o.match.score}%`;
    });
    const text = [`<b>${esc(t("bot.digestTitle"))}</b>`, esc(t("bot.digestLead")), "", ...lines, "", `<i>${esc(t("bot.digestFooter"))}</i>`].join("\n");
    const r = await send(api, u.telegram_id!, text, kb);
    await settle(logId, u.id, r);
    stats[r.result]++;
    await sleep(GAP_MS);
  }
  return stats;
}
