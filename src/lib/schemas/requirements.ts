import { z } from "zod";
import { ESSAY_TAGS, REQUIRED_DOCUMENTS, TEST_KINDS } from "../constants";
import { localizedText } from "./common";

/**
 * What a programme asks for in its application (v2 §1b). Only what the official site states;
 * anything the site does not say stays out (empty list / 0 / null), never a guess.
 */
const TestOption = z.strictObject({
  test: z.enum(TEST_KINDS),
  /** Minimum score if the site gives one. */
  min: z.number().min(0).max(1600).nullable().default(null),
});

export const RequirementsSchema = z.strictObject({
  documents: z.array(z.enum(REQUIRED_DOCUMENTS)).max(REQUIRED_DOCUMENTS.length).default([]),
  /** Each entry is one requirement met by any of its options (e.g. IELTS 7 or TOEFL 100). */
  tests: z
    .array(z.strictObject({ any_of: z.array(TestOption).min(1).max(6), required: z.boolean().default(true) }))
    .max(6)
    .default([]),
  essays: z
    .array(
      z.strictObject({
        prompt: localizedText(1000),
        max_words: z.int().positive().max(5000).nullable().default(null),
        /** Which of the student's essay tags fit this prompt. */
        tags: z.array(z.enum(ESSAY_TAGS)).max(ESSAY_TAGS.length).default([]),
      }),
    )
    .max(10)
    .default([]),
  recommendations: z.int().min(0).max(6).default(0),
  notes: localizedText(1000).nullable().default(null),
});
export type Requirements = z.output<typeof RequirementsSchema>;
