/**
 * GoChance Pro (pure part, no I/O). The opportunity base stays free; Pro unlocks the essay
 * check, more than FREE_PLAN_LIMIT applications in "My plan", plan/tracker reminders in the bot,
 * the form-fill extension and PRO_DOC_QUOTA_BYTES of documents. Paid with Telegram Stars.
 */

export type ProPlan = "month" | "season";

/** Prices in Telegram Stars. ~1 star ≈ 250 sum for the buyer, so ~50k sum / ~150k sum. */
export const PRO_PRICES: Record<ProPlan, number> = { month: 199, season: 599 };

export const FREE_PLAN_LIMIT = 3;
export const PRO_DOC_QUOTA_BYTES = 500 * 1024 * 1024;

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

/** Invoice payload <-> plan. The payload is ours, but still checked on the way back. */
export const proPayload = (plan: ProPlan, userId: string) => `pro:${plan}:${userId}`;
export function parseProPayload(p: string): { plan: ProPlan; userId: string } | null {
  const m = /^pro:(month|season):([0-9a-f-]{36})$/.exec(p);
  return m ? { plan: m[1] as ProPlan, userId: m[2]! } : null;
}
