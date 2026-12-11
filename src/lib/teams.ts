import "server-only";
import { db, must } from "./db/client";
import { contactOf, ReportSchema, TeamPostSchema, TeamRequestSchema } from "./schemas/team";
import { tr, type Locale } from "./types";

/** Team search (v2 stage 7). Usernames leave the server only for accepted requests. */

interface PostRow {
  id: string;
  user_id: string;
  opportunity_id: string;
  kind: "need_team" | "need_member";
  role: string;
  grade: number | null;
  city: string | null;
  online: boolean;
  description: string;
  status: string;
  created_at: string;
}
const POST_COLS = "id, user_id, opportunity_id, kind, role, grade, city, online, description, status, created_at";

async function oppTitles(ids: string[], locale: Locale) {
  if (!ids.length) return new Map<string, { slug: string; title: string }>();
  const rows = must(await db().from("opportunities_public").select("id, slug, title").in("id", [...new Set(ids)])) as { id: string; slug: string; title: never }[];
  return new Map(rows.map((o) => [o.id, { slug: o.slug, title: tr(o.title, locale) }]));
}

/** Open posts, optionally for one opportunity; with a user, also what they already asked. */
export async function teamBoard(locale: Locale, userId: string | null, oppSlug: string | null) {
  let oppId: string | null = null;
  if (oppSlug) {
    const { data } = await db().from("opportunities_public").select("id").eq("slug", oppSlug).maybeSingle();
    oppId = (data?.id as string | undefined) ?? null;
  }
  let q = db().from("team_posts").select(POST_COLS).eq("status", "open").order("created_at", { ascending: false }).limit(100);
  if (oppId) q = q.eq("opportunity_id", oppId);
  const posts = must(await q) as PostRow[];
  const [opps, asked] = await Promise.all([
    oppTitles(posts.map((p) => p.opportunity_id), locale),
    userId && posts.length ? db().from("team_requests").select("post_id, status").eq("user_id", userId).in("post_id", posts.map((p) => p.id)) : null,
  ]);
  const mine = new Map(asked ? (must(asked) as { post_id: string; status: string }[]).map((a) => [a.post_id, a.status]) : []);
  return posts.flatMap(({ user_id, ...p }) => {
    const o = opps.get(p.opportunity_id);
    return o ? [{ ...p, opp: o, own: user_id === userId, asked: mine.get(p.id) ?? null }] : [];
  });
}

/** The user's posts with incoming requests, and the requests they sent; contacts only when accepted. */
export async function myTeams(userId: string, locale: Locale) {
  const posts = must(await db().from("team_posts").select(POST_COLS).eq("user_id", userId).neq("status", "hidden").order("created_at", { ascending: false })) as PostRow[];
  const [incoming, sent] = await Promise.all([
    posts.length ? db().from("team_requests").select("id, post_id, user_id, message, status").in("post_id", posts.map((p) => p.id)).order("created_at") : null,
    db().from("team_requests").select("id, post_id, status, message").eq("user_id", userId).order("created_at", { ascending: false }),
  ]);
  const inc = incoming ? (must(incoming) as { id: string; post_id: string; user_id: string; message: string | null; status: string }[]) : [];
  const out = must(sent) as { id: string; post_id: string; status: string; message: string | null }[];
  const sentPosts = out.length ? (must(await db().from("team_posts").select(POST_COLS).in("id", out.map((r) => r.post_id))) as PostRow[]) : [];
  const userIds = [...inc.map((r) => r.user_id), ...sentPosts.map((p) => p.user_id)];
  const users = new Map(
    userIds.length
      ? (must(await db().from("users").select("id, first_name, grade, telegram_username").in("id", [...new Set(userIds)])) as { id: string; first_name: string | null; grade: number | null; telegram_username: string | null }[]).map((u) => [u.id, u])
      : [],
  );
  const opps = await oppTitles([...posts, ...sentPosts].map((p) => p.opportunity_id), locale);
  return {
    posts: posts.map((p) => ({
      ...p,
      opp: opps.get(p.opportunity_id) ?? null,
      requests: inc
        .filter((r) => r.post_id === p.id)
        .map((r) => {
          const u = users.get(r.user_id);
          return { id: r.id, status: r.status, message: r.message, name: u?.first_name ?? null, grade: u?.grade ?? null, contact: contactOf(r.status, u?.telegram_username ?? null) };
        }),
    })),
    sent: out.flatMap((r) => {
      const p = sentPosts.find((x) => x.id === r.post_id);
      if (!p) return [];
      return [{ id: r.id, status: r.status, role: p.role, opp: opps.get(p.opportunity_id) ?? null, contact: contactOf(r.status, users.get(p.user_id)?.telegram_username ?? null) }];
    }),
  };
}

export async function createPost(userId: string, raw: unknown): Promise<boolean> {
  const p = TeamPostSchema.safeParse(raw);
  if (!p.success) return false;
  const { data: o } = await db().from("opportunities_public").select("id").eq("slug", p.data.opportunity_slug).maybeSingle();
  if (!o) return false;
  const { opportunity_slug: _, ...rest } = p.data;
  return !(await db().from("team_posts").insert({ ...rest, user_id: userId, opportunity_id: o.id })).error;
}

export async function closePost(userId: string, id: string): Promise<void> {
  await db().from("team_posts").update({ status: "closed" }).eq("id", id).eq("user_id", userId).eq("status", "open");
}

/** Returns the post author's id to notify, or null. */
export async function sendRequest(userId: string, raw: unknown): Promise<string | null> {
  const p = TeamRequestSchema.safeParse(raw);
  if (!p.success) return null;
  const { data: post } = await db().from("team_posts").select("user_id").eq("id", p.data.post_id).eq("status", "open").maybeSingle();
  if (!post || post.user_id === userId) return null;
  const { error } = await db().from("team_requests").insert({ ...p.data, user_id: userId });
  return error ? null : (post.user_id as string);
}

/** The post author accepts or declines; returns the requester's id to notify, or null. */
export async function answerRequest(userId: string, id: string, accept: boolean): Promise<string | null> {
  const { data: r } = await db().from("team_requests").select("id, user_id, status, post_id").eq("id", id).maybeSingle();
  if (!r || r.status !== "pending") return null;
  const { data: post } = await db().from("team_posts").select("id").eq("id", r.post_id).eq("user_id", userId).maybeSingle();
  if (!post) return null;
  const { error } = await db().from("team_requests").update({ status: accept ? "accepted" : "declined" }).eq("id", id);
  return error ? null : (r.user_id as string);
}

export async function report(userId: string, raw: unknown): Promise<boolean> {
  const p = ReportSchema.safeParse(raw);
  if (!p.success) return false;
  return !(await db().from("reports").upsert({ ...p.data, user_id: userId }, { onConflict: "user_id,target_kind,target_id", ignoreDuplicates: true })).error;
}

// ---- admin ----

export async function openReports() {
  const rows = must(await db().from("reports").select("id, target_kind, target_id, reason, created_at").eq("status", "open").order("created_at")) as {
    id: string;
    target_kind: string;
    target_id: string;
    reason: string;
  }[];
  const postIds = rows.filter((r) => r.target_kind === "team_post").map((r) => r.target_id);
  const posts = postIds.length ? (must(await db().from("team_posts").select("id, role, description, status").in("id", postIds)) as { id: string; role: string; description: string; status: string }[]) : [];
  return rows.map((r) => ({ ...r, post: posts.find((p) => p.id === r.target_id) ?? null }));
}

/** Resolve a report; `hide` also hides the reported post (or sends a story back to moderation). */
export async function resolveReport(id: string, hide: boolean): Promise<void> {
  const { data: r } = await db().from("reports").select("target_kind, target_id").eq("id", id).maybeSingle();
  if (!r) return;
  if (hide && r.target_kind === "team_post") await db().from("team_posts").update({ status: "hidden" }).eq("id", r.target_id);
  if (hide && r.target_kind === "story") await db().from("stories").update({ status: "pending" }).eq("id", r.target_id);
  await db().from("reports").update({ status: "resolved" }).eq("target_kind", r.target_kind).eq("target_id", r.target_id);
}
