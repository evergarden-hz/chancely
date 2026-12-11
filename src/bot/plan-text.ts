import { formatDate } from "../lib/format";
import type { Locale } from "../lib/types";
import { esc, translator } from "./i18n";

export type PlanLine = { opp: string; step: string; date?: string };

/** One message: today's steps, then the overdue ones that were moved; grouped by application. */
export function planText(locale: Locale, today: PlanLine[], moved: PlanLine[]): string {
  const t = translator(locale);
  const group = (lines: PlanLine[]) =>
    [...new Set(lines.map((l) => l.opp))].flatMap((opp, i) => [
      ...(i ? [""] : []),
      `<b>${esc(opp)}</b>`,
      ...lines.filter((l) => l.opp === opp).map((l) => `• ${esc(l.step)}${l.date ? ` — ${esc(t("bot.planBy", { date: formatDate(l.date, locale, { year: undefined }) }))}` : ""}`),
    ]);
  const out: string[] = [];
  if (today.length) out.push(`<b>${esc(t("bot.planToday"))}</b>`, "", ...group(today));
  if (moved.length) out.push(...(out.length ? [""] : []), esc(t("bot.planMoved")), "", ...group(moved));
  return out.join("\n");
}
