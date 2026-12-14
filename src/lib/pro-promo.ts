/**
 * Quiet Pro promo: one small card, no popups. After "Hide" it stays hidden for PROMO_SNOOZE_DAYS.
 * Browser-only (localStorage); shared by the site and the Mini App.
 */
const KEY = "gc-pro-promo-hidden-at";
export const PROMO_SNOOZE_DAYS = 30;

export function promoSnoozed(now = Date.now()): boolean {
  try {
    const at = Number(localStorage.getItem(KEY));
    return at > 0 && now - at < PROMO_SNOOZE_DAYS * 86_400_000;
  } catch {
    return false;
  }
}

export function snoozePromo(now = Date.now()): void {
  try {
    localStorage.setItem(KEY, String(now));
  } catch {
    /* private mode: just hide for this view */
  }
}
