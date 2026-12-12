import "server-only";
import { db, must } from "./db/client";
import { essayPreview, extendPro, isPlan, isPro, type Product } from "./pro";

export async function isProUser(userId: string): Promise<boolean> {
  const { data } = await db().from("users").select("pro_until").eq("id", userId).maybeSingle();
  return isPro(data as { pro_until: string | null } | null);
}

/**
 * Record a successful Stars payment; for a Pro plan also extend pro_until. Idempotent on
 * Telegram's charge id: a repeated update returns `duplicate` without extending twice.
 */
export async function applyStarPayment(input: {
  userId: string;
  telegramId: number;
  product: Product;
  stars: number;
  chargeId: string;
}): Promise<{ proUntil: Date | null; duplicate: boolean }> {
  const { data: seen } = await db().from("star_payments").select("pro_until").eq("charge_id", input.chargeId).maybeSingle();
  if (seen) {
    const p = (seen as { pro_until: string | null }).pro_until;
    return { proUntil: p ? new Date(p) : null, duplicate: true };
  }
  let until: Date | null = null;
  if (isPlan(input.product)) {
    const { data: u, error } = await db().from("users").select("pro_until").eq("id", input.userId).single();
    if (error) throw new Error(error.message);
    until = extendPro((u as { pro_until: string | null }).pro_until, input.product);
  }
  const ins = await db().from("star_payments").insert({
    user_id: input.userId,
    telegram_id: input.telegramId,
    product: input.product,
    stars: input.stars,
    charge_id: input.chargeId,
    pro_until: until?.toISOString() ?? null,
  });
  if (ins.error) {
    // A concurrent copy of the same update got there first.
    if (ins.error.code === "23505") return { proUntil: until, duplicate: true };
    throw new Error(ins.error.message);
  }
  if (until) {
    const upd = await db().from("users").update({ pro_until: until.toISOString() }).eq("id", input.userId);
    if (upd.error) throw new Error(upd.error.message);
  }
  return { proUntil: until, duplicate: false };
}

export interface WinnerEssay {
  id: string;
  program: string;
  year: number | null;
  author_note: string | null;
  prompt: string | null;
  body: string;
  analysis: string | null;
  opportunity: { slug: string } | null;
  locked: boolean;
}

/** Published winners' essays. Free users get a preview of the text and no analysis. */
export async function winnerEssays(pro: boolean): Promise<WinnerEssay[]> {
  const rows = must(
    await db()
      .from("winner_essays")
      .select("id, program, year, author_note, prompt, body, analysis, opportunity:opportunities(slug)")
      .eq("published", true)
      .order("created_at", { ascending: false })
      .limit(200),
  ) as unknown as Omit<WinnerEssay, "locked">[];
  return rows.map((e) => (pro ? { ...e, locked: false } : { ...e, body: essayPreview(e.body), analysis: null, locked: true }));
}
