/** How opportunities look in chat: short card, full details, keyboards, deadline line. */
import { InlineKeyboard } from "grammy";
import { countryName, formatDate, monthName } from "../lib/format";
import type { MatchResult } from "../lib/matching";
import { siteUrl } from "../lib/site";
import { tr, type Locale, type PublicOpportunity } from "../lib/types";
import { esc, type T } from "./i18n";

export const TYPE_EMOJI: Record<string, string> = { olympiad: "🏅", contest_grant: "🏆", summer_program: "☀️", scholarship: "🎓" };

/** Telegram refuses non-public URLs in buttons (e.g. http://localhost): only https links are attached. */
export function publicUrl(url: string | null | undefined): string | null {
  return url && /^https:\/\/[^/]+\.[^/]+/.test(url) ? url : null;
}

export function sitePage(locale: Locale, slug: string): string | null {
  return publicUrl(`${siteUrl()}/${locale}/opportunities/${slug}`);
}

export function deadlineText(o: PublicOpportunity, t: T, locale: Locale): string {
  if (o.application_deadline && o.days_left !== null && o.days_left >= 0)
    return `📅 ${formatDate(o.application_deadline, locale)} · ${t("deadline.daysLeft", { days: o.days_left })}`;
  if (o.application_deadline) return `📅 ${formatDate(o.application_deadline, locale)} · ${t("deadline.closed")}`;
  if (o.tags.includes("rolling")) return `📅 ${t("deadline.rolling")}`;
  if (o.typical_deadline_month) return `📅 ${t("deadline.usually", { month: monthName(o.typical_deadline_month, locale, "inText") })}`;
  if (o.application_mode !== "direct") return `📅 ${t(`mode.${o.application_mode}`)}`;
  return `📅 ${t("deadline.none")}`;
}

function where(o: PublicOpportunity, t: T, locale: Locale): string {
  if (o.format === "online") return t("opp.online");
  return [o.city, countryName(o.country, locale)].filter(Boolean).join(", ") || t("catalog.online");
}

function reasonsText(m: MatchResult, t: T): string {
  const reasons = m.reasons.map((r) => (r.key === "subject" && r.subject ? t("reason.subject", { subject: t(`subject.${r.subject}`) }) : t(`reason.${r.key}`)));
  return [t("bot.match", { score: m.score }), ...reasons].join(" · ");
}

export function cardText(o: PublicOpportunity, t: T, locale: Locale, match?: MatchResult): string {
  const lines = [
    `${TYPE_EMOJI[o.type] ?? "•"} <b>${esc(tr(o.title, locale))}</b>`,
    `<i>${esc(t(`type.${o.type}`))} · ${esc(where(o, t, locale))}</i>`,
    "",
    esc(tr(o.short_description, locale)),
    "",
    esc(deadlineText(o, t, locale)),
  ];
  if (match) lines.push(esc(reasonsText(match, t)));
  return lines.join("\n");
}

export function detailsText(o: PublicOpportunity, t: T, locale: Locale): string {
  const facts: string[] = [];
  const add = (label: string, value: string | null | undefined) => value && facts.push(`<b>${esc(label)}:</b> ${esc(value)}`);
  add(t("opp.organizer"), o.organizer);
  if (o.grade_min !== null && o.grade_max !== null)
    add(t("opp.who"), o.grade_min === o.grade_max ? t("opp.gradeOne", { grade: o.grade_min }) : t("opp.grades", { min: o.grade_min, max: o.grade_max }));
  else if (o.age_min !== null && o.age_max !== null) add(t("opp.who"), t("opp.ages", { min: o.age_min, max: o.age_max }));
  add(t("opp.where"), where(o, t, locale));
  if (o.event_start) add(t("opp.dates"), o.event_end && o.event_end !== o.event_start ? `${formatDate(o.event_start, locale)} – ${formatDate(o.event_end, locale)}` : formatDate(o.event_start, locale));
  add(t("opp.cost"), o.cost_type ? t(`cost.${o.cost_type}`) : null);
  add(t("opp.funding"), o.funding ? t(`funding.${o.funding}`) : null);
  add(t("opp.howToApply"), t(`mode.${o.application_mode}`));
  if (o.min_english_level && o.min_english_level !== "none") add(t("opp.language"), t("opp.minEnglish", { level: o.min_english_level.toUpperCase() }));

  const desc = tr(o.description, locale);
  const note = tr(o.deadline_note, locale);
  return [
    `${TYPE_EMOJI[o.type] ?? "•"} <b>${esc(tr(o.title, locale))}</b>`,
    "",
    esc(desc.length > 1500 ? `${desc.slice(0, 1500)}…` : desc),
    "",
    ...facts,
    "",
    esc(deadlineText(o, t, locale)),
    ...(note ? [`<i>${esc(note)}</i>`] : []),
    ...(o.verification_status !== "verified" ? ["", `⚠️ ${esc(t("verification.needsCheckHint"))}`] : []),
  ].join("\n");
}

/** Under a recommendation: Save / Not interested / Details. */
export function cardKeyboard(o: PublicOpportunity, t: T, saved: boolean): InlineKeyboard {
  return new InlineKeyboard()
    .text(saved ? t("bot.saved") : t("bot.save"), `c:s:${o.id}`)
    .text(t("bot.notInterested"), `c:n:${o.id}`)
    .row()
    .text(t("bot.more"), `m:${o.id}`);
}

/** Under the details view: Save / Remind, then links. */
export function detailsKeyboard(o: PublicOpportunity, t: T, locale: Locale, saved: { remind: boolean } | null): InlineKeyboard {
  const kb = new InlineKeyboard().text(saved ? t("bot.unsave") : t("bot.save"), `d:s:${o.id}`);
  if (saved) kb.text(saved.remind ? t("bot.remindOff") : t("bot.remindOn"), `d:r:${o.id}`);
  kb.row();
  const site = sitePage(locale, o.slug);
  if (site) kb.url(t("bot.openSite"), site);
  const official = publicUrl(o.application_url ?? o.official_url);
  if (official) kb.url(t("bot.official"), official);
  return kb;
}

/** A numbered list + number buttons that open details. */
export function listMessage(items: PublicOpportunity[], t: T, locale: Locale, header: string, offset = 0): { text: string; keyboard: InlineKeyboard } {
  const kb = new InlineKeyboard();
  const lines = items.map((o, i) => {
    kb.text(String(offset + i + 1), `m:${o.id}`);
    if ((i + 1) % 5 === 0) kb.row();
    return `<b>${offset + i + 1}.</b> ${TYPE_EMOJI[o.type] ?? ""} ${esc(tr(o.title, locale))}\n    ${esc(deadlineText(o, t, locale))}`;
  });
  return { text: [header, "", ...lines].join("\n"), keyboard: kb };
}
