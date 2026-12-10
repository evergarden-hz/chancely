import { savedMap } from "@/bot/data";
import { rankOpportunities } from "@/lib/matching";
import { listPublic, parseFilters } from "@/lib/opportunities";
import { matchProfileOf } from "@/lib/profile";
import { toCard } from "@/lib/tma/present";
import { json, withTmaUser } from "@/lib/tma/route";
import type { MatchResult } from "@/lib/matching";
import type { PublicOpportunity } from "@/lib/types";

export const runtime = "nodejs";

const PAGE = 20;

/**
 * Catalog for the Mini App. Same filters as the website (?q, type, subject, budget, deadline),
 * plus `mine=1` (fits my grade) and `sort=match|deadline`. Paged with `offset`.
 */
export async function GET(req: Request) {
  return withTmaUser(req, async (user) => {
    const sp = Object.fromEntries(new URL(req.url).searchParams);
    const f = parseFilters(sp);
    if (sp.mine === "1" && user.grade) f.grade = user.grade;
    const profile = matchProfileOf(user);
    const sort = f.sort ?? (profile ? "match" : "deadline");

    const [rows, saved] = await Promise.all([listPublic(f), savedMap(user.id)]);
    let list: (PublicOpportunity & { match?: MatchResult })[] = rows;
    if (sort === "match" && profile) list = rankOpportunities(rows, profile);

    const offset = Math.max(0, Math.min(Number(sp.offset) || 0, 5000));
    const items = list.slice(offset, offset + PAGE).map((o) => {
      const s = saved.get(o.id);
      return toCard(o, user.language, o.match ?? null, s ? { status: s.status, remind: s.remind, result: null, notes: null } : null);
    });
    return json({ items, total: list.length, offset, sort, hasMore: offset + PAGE < list.length });
  });
}
