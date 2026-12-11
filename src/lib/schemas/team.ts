import { z } from "zod";

const opt = (max: number) => z.string().trim().max(max).transform((s) => s || null).nullable().default(null);

/** A team post (v2 stage 7). */
export const TeamPostSchema = z.strictObject({
  opportunity_slug: z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/),
  kind: z.enum(["need_team", "need_member"]),
  role: z.string().trim().min(2).max(60),
  grade: z.preprocess((v) => (v === "" || v == null ? null : v), z.coerce.number().int().min(5).max(12).nullable()),
  city: opt(60),
  online: z.boolean(),
  description: z.string().trim().min(10).max(600),
});
export type TeamPostInput = z.output<typeof TeamPostSchema>;

export const TeamRequestSchema = z.strictObject({ post_id: z.uuid(), message: opt(300) });
export const ReportSchema = z.strictObject({ target_kind: z.enum(["team_post", "story"]), target_id: z.uuid(), reason: z.string().trim().min(3).max(500) });

/** What each side sees of the other: the Telegram username only once the request is accepted. */
export function contactOf(status: string, username: string | null): string | null {
  return status === "accepted" && username ? `@${username}` : null;
}
