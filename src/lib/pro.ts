/**
 * GoChance Pro (pure part, no I/O). The opportunity base stays free. Pro gives what a chat bot
 * can't: essays of admitted students with an analysis, same-day alerts about new matching
 * programmes (free users get the weekly digest), the auto-plan for more than FREE_PLAN_LIMIT
 * applications with step reminders, and the closed Pro chat with a monthly live session.
 * One-off purchases: an essay review by a mentor and a mock interview. Paid with Telegram Stars.
 */

export type ProPlan = "month" | "season";
export type OneOff = "essay_review" | "mock_interview";
export type Product = ProPlan | OneOff;

/** Prices in Telegram Stars (~1 star ≈ 250 sum for the buyer). */
export const PRICES: Record<Product, number> = { month: 199, season: 599, essay_review: 299, mock_interview: 399 };
export const PRO_PLANS: readonly ProPlan[] = ["month", "season"];
export const ONE_OFFS: readonly OneOff[] = ["essay_review", "mock_interview"];
export const isPlan = (p: Product): p is ProPlan => p === "month" || p === "season";

export const FREE_PLAN_LIMIT = 3;
/** Free readers see this much of a winner's essay. */
export const ESSAY_PREVIEW_CHARS = 400;

const DAY = 86_400_000;
const TASHKENT_OFFSET = 5 * 3600_000;

export function isPro(user: { pro_until?: string | null } | null | undefined, now = new Date()): boolean {
  return !!user?.pro_until && new Date(user.pro_until).getTime() > now.getTime();
}

/** End of the admission season: 31 March 23:59:59 Tashkent, the next one at least 60 days away. */
export function seasonEnd(now = new Date()): Date {
  let year = new Date(now.getTime() + TASHKENT_OFFSET).getUTCFullYear();
  for (;;) {
    const end = new Date(Date.UTC(year, 3, 1) - TASHKENT_OFFSET - 1000);
    if (end.getTime() - now.getTime() >= 60 * DAY) return end;
    year++;
  }
}

/** New pro_until after paying for a plan. A month adds 30 days on top of time already paid. */
export function extendPro(current: string | null | undefined, plan: ProPlan, now = new Date()): Date {
  const base = Math.max(now.getTime(), current ? new Date(current).getTime() || 0 : 0);
  if (plan === "month") return new Date(base + 30 * DAY);
  return new Date(Math.max(base, seasonEnd(now).getTime()));
}

/** Invoice payload <-> product. The payload is ours, but still checked on the way back. */
export const payPayload = (product: Product, userId: string) => `pay:${product}:${userId}`;
export function parsePayPayload(p: string): { product: Product; userId: string } | null {
  const m = /^pay:(month|season|essay_review|mock_interview):([0-9a-f-]{36})$/.exec(p);
  return m ? { product: m[1] as Product, userId: m[2]! } : null;
}

export function essayPreview(body: string): string {
  if (body.length <= ESSAY_PREVIEW_CHARS) return body;
  const cut = body.slice(0, ESSAY_PREVIEW_CHARS);
  return `${cut.slice(0, Math.max(cut.lastIndexOf(" "), ESSAY_PREVIEW_CHARS - 40))}…`;
}
