import "server-only";
import { db } from "./db/client";
import { extendPro, isPro, type ProPlan } from "./pro";

export async function isProUser(userId: string): Promise<boolean> {
  const { data } = await db().from("users").select("pro_until").eq("id", userId).maybeSingle();
  return isPro(data as { pro_until: string | null } | null);
}

/**
 * Record a successful Stars payment and extend Pro. Idempotent on Telegram's charge id:
 * a repeated update returns the stored result without extending twice.
 */
export async function applyStarPayment(input: {
  userId: string;
  telegramId: number;
  plan: ProPlan;
  stars: number;
  chargeId: string;
}): Promise<Date> {
  const { data: seen } = await db().from("star_payments").select("pro_until").eq("charge_id", input.chargeId).maybeSingle();
  if (seen) return new Date((seen as { pro_until: string }).pro_until);
  const { data: u, error } = await db().from("users").select("pro_until").eq("id", input.userId).single();
  if (error) throw new Error(error.message);
  const until = extendPro((u as { pro_until: string | null }).pro_until, input.plan);
  const ins = await db().from("star_payments").insert({
    user_id: input.userId,
    telegram_id: input.telegramId,
    plan: input.plan,
    stars: input.stars,
    charge_id: input.chargeId,
    pro_until: until.toISOString(),
  });
  if (ins.error) {
    // A concurrent copy of the same update got there first.
    if (ins.error.code === "23505") return until;
    throw new Error(ins.error.message);
  }
  const upd = await db().from("users").update({ pro_until: until.toISOString() }).eq("id", input.userId);
  if (upd.error) throw new Error(upd.error.message);
  return until;
}
