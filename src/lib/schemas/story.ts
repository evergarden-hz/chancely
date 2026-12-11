import { z } from "zod";
import { STORY_OUTCOMES } from "../constants";

const text = (min: number, max: number) => z.string().trim().min(min).max(max);
const optional = (max: number) => z.string().trim().max(max).transform((s) => s || null).nullable().default(null);

/** A graduate story as the author submits it (v2 stage 6). Consent is required. */
export const StoryInputSchema = z
  .strictObject({
    opportunity_slug: z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/),
    outcome: z.enum(STORY_OUTCOMES),
    year: z.coerce.number().int().min(2000).max(2100),
    scores: optional(300),
    essay: optional(1500),
    mistakes: optional(1500),
    advice: text(20, 2000),
    show_name: z.boolean().default(false),
    display_name: optional(60),
    consent: z.literal(true),
  })
  .refine((s) => !s.show_name || !!s.display_name, { path: ["display_name"], message: "name required" });
export type StoryInput = z.output<typeof StoryInputSchema>;

export const QuestionSchema = z.strictObject({ story_id: z.uuid(), question: text(10, 500) });
export const AnswerSchema = z.strictObject({ id: z.uuid(), answer: text(1, 1500) });
