import "server-only";
import { db, must } from "./db/client";
import { AnswerSchema, QuestionSchema, StoryInputSchema } from "./schemas/story";
import { tr, type Locale } from "./types";

/** Graduate stories (v2 stage 6): published only after moderation, the name only if the author allows it. */

const PUBLIC_COLS = "id, opportunity_id, outcome, year, scores, essay, mistakes, advice, show_name, display_name, created_at";

export interface PublicStory {
  id: string;
  opportunity_id: string;
  outcome: "admitted" | "won" | "participated";
  year: number;
  scores: string | null;
  essay: string | null;
  mistakes: string | null;
  advice: string;
  name: string | null;
  qa: { question: string; answer: string }[];
}

async function withQa(rows: (Omit<PublicStory, "name" | "qa"> & { show_name: boolean; display_name: string | null })[]): Promise<PublicStory[]> {
  if (!rows.length) return [];
  const qs = must(await db().from("story_questions").select("story_id, question, answer").eq("status", "published").in("story_id", rows.map((r) => r.id)).order("created_at")) as {
    story_id: string;
    question: string;
    answer: string;
  }[];
  return rows.map(({ show_name, display_name, ...r }) => ({ ...r, name: show_name ? display_name : null, qa: qs.filter((q) => q.story_id === r.id) }));
}

export async function storiesFor(opportunityId: string): Promise<PublicStory[]> {
  return withQa(must(await db().from("stories").select(PUBLIC_COLS).eq("status", "approved").eq("opportunity_id", opportunityId).order("year", { ascending: false }).limit(20)) as never);
}

/** All published stories with the opportunity title, newest first. */
export async function allStories(locale: Locale) {
  const rows = await withQa(must(await db().from("stories").select(PUBLIC_COLS).eq("status", "approved").order("created_at", { ascending: false }).limit(100)) as never);
  if (!rows.length) return [];
  const opps = new Map(
    (must(await db().from("opportunities_public").select("id, slug, title").in("id", [...new Set(rows.map((r) => r.opportunity_id))])) as { id: string; slug: string; title: never }[]).map((o) => [o.id, o]),
  );
  return rows.flatMap((r) => {
    const o = opps.get(r.opportunity_id);
    return o ? [{ ...r, opp: { slug: o.slug, title: tr(o.title, locale) } }] : [];
  });
}

/** The author's own stories with status, and approved questions waiting for an answer. */
export async function myStories(userId: string, locale: Locale) {
  const rows = must(await db().from("stories").select("id, opportunity_id, status, review_note, created_at").eq("user_id", userId).order("created_at", { ascending: false })) as {
    id: string;
    opportunity_id: string;
    status: string;
    review_note: string | null;
  }[];
  if (!rows.length) return [];
  const [opps, qs] = await Promise.all([
    db().from("opportunities_public").select("id, slug, title").in("id", rows.map((r) => r.opportunity_id)),
    db().from("story_questions").select("id, story_id, question").eq("status", "approved").in("story_id", rows.map((r) => r.id)),
  ]);
  const byId = new Map((must(opps) as { id: string; slug: string; title: never }[]).map((o) => [o.id, o]));
  const questions = must(qs) as { id: string; story_id: string; question: string }[];
  return rows.map((r) => ({ ...r, opp: byId.get(r.opportunity_id) ? { slug: byId.get(r.opportunity_id)!.slug, title: tr(byId.get(r.opportunity_id)!.title, locale) } : null, questions: questions.filter((q) => q.story_id === r.id) }));
}

export async function submitStory(userId: string, raw: unknown): Promise<boolean> {
  const p = StoryInputSchema.safeParse(raw);
  if (!p.success) return false;
  const { data: o } = await db().from("opportunities_public").select("id").eq("slug", p.data.opportunity_slug).maybeSingle();
  if (!o) return false;
  const { opportunity_slug: _, consent: __, ...rest } = p.data;
  return !(await db().from("stories").insert({ ...rest, user_id: userId, opportunity_id: o.id, consent_at: new Date().toISOString() })).error;
}

export async function deleteStory(userId: string, id: string): Promise<void> {
  await db().from("stories").delete().eq("id", id).eq("user_id", userId);
}

export async function askQuestion(userId: string, raw: unknown): Promise<boolean> {
  const p = QuestionSchema.safeParse(raw);
  if (!p.success) return false;
  const { data: s } = await db().from("stories").select("user_id").eq("id", p.data.story_id).eq("status", "approved").maybeSingle();
  if (!s || s.user_id === userId) return false;
  return !(await db().from("story_questions").insert({ ...p.data, user_id: userId })).error;
}

/** Only the story's author answers, only an approved question; the answer then waits for the admin. */
export async function answerQuestion(userId: string, raw: unknown): Promise<boolean> {
  const p = AnswerSchema.safeParse(raw);
  if (!p.success) return false;
  const { data: q } = await db().from("story_questions").select("id, status, story_id").eq("id", p.data.id).maybeSingle();
  if (!q || q.status !== "approved") return false;
  const { data: own } = await db().from("stories").select("id").eq("id", q.story_id).eq("user_id", userId).maybeSingle();
  if (!own) return false;
  return !(await db().from("story_questions").update({ answer: p.data.answer, status: "answered" }).eq("id", p.data.id)).error;
}

// ---- admin ----

export async function moderationQueue() {
  const [stories, questions] = await Promise.all([
    db().from("stories").select("id, outcome, year, scores, essay, mistakes, advice, show_name, display_name, opportunity_id, created_at").eq("status", "pending").order("created_at"),
    db().from("story_questions").select("id, question, answer, status, story_id").in("status", ["pending", "answered"]).order("created_at"),
  ]);
  return { stories: must(stories) as Record<string, string | number | boolean | null>[], questions: must(questions) as { id: string; question: string; answer: string | null; status: string }[] };
}

export async function moderateStory(id: string, approve: boolean, note: string | null) {
  await db().from("stories").update({ status: approve ? "approved" : "rejected", review_note: note }).eq("id", id).eq("status", "pending");
}

/** pending -> approved | rejected (the question); answered -> published | approved again (answer sent back). */
export async function moderateQuestion(id: string, approve: boolean) {
  const { data: q } = await db().from("story_questions").select("status").eq("id", id).maybeSingle();
  if (!q) return;
  if (q.status === "pending") await db().from("story_questions").update({ status: approve ? "approved" : "rejected" }).eq("id", id);
  if (q.status === "answered") await db().from("story_questions").update(approve ? { status: "published" } : { status: "approved", answer: null }).eq("id", id);
}
