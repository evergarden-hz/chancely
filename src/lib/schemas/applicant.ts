import { z } from "zod";
import { DOC_MAX_BYTES, DOCUMENT_KINDS, ESSAY_TAGS, PROOF_MIME_TYPES, RECOMMENDER_STATUSES, SUBJECTS, TEST_KINDS } from "../constants";
import { countryCode, isoDate, nonEmpty } from "./common";

const opt = (max: number) => z.string().trim().max(max).nullable();
const latinName = z.string().trim().regex(/^[A-Za-z][A-Za-z' -]{0,99}$/, "Latin letters as in the passport").nullable();

/** School subjects shown in the grades table (a subset of SUBJECTS). */
export const GRADE_SUBJECTS = ["math", "physics", "chemistry", "biology", "computer_science", "history", "geography", "literature", "languages"] as const satisfies readonly (typeof SUBJECTS)[number][];
export const GRADE_YEARS = ["9", "10", "11"] as const;

/** "Data for applications" (v2 §1.1). No passport number, birth date or address on purpose. */
export const ApplicantProfileSchema = z.strictObject({
  legal_first_name: latinName,
  legal_last_name: latinName,
  citizenship: countryCode.nullable(),
  city: opt(100),
  contact_email: z.email().max(254).nullable(),
  contact_phone: z.string().trim().regex(/^\+?[0-9 ()-]{5,20}$/).nullable(),
  school_name: opt(200),
  grade_avg: z.number().min(1).max(5).nullable(),
  grades: z.partialRecord(z.enum(GRADE_YEARS), z.partialRecord(z.enum(GRADE_SUBJECTS), z.int().min(1).max(5))),
});
export type ApplicantProfileInput = z.infer<typeof ApplicantProfileSchema>;

export const TestScoreSchema = z
  .strictObject({
    test: z.enum(TEST_KINDS),
    test_name: opt(100),
    score: z.number().min(0).max(1600),
    sub_scores: opt(200),
    taken_on: isoDate.nullable(),
    valid_until: isoDate.nullable(),
  })
  .refine((t) => t.test !== "other" || !!t.test_name, { path: ["test_name"] })
  .refine((t) => !t.taken_on || !t.valid_until || t.taken_on <= t.valid_until, { path: ["valid_until"] });
export type TestScoreInput = z.infer<typeof TestScoreSchema>;

export const EssaySchema = z.strictObject({
  title: nonEmpty(200),
  tags: z.array(z.enum(ESSAY_TAGS)).max(ESSAY_TAGS.length),
  body: z.string().max(20000),
});
export type EssayInput = z.infer<typeof EssaySchema>;

export const RecommenderSchema = z.strictObject({
  name: nonEmpty(200),
  position: opt(200),
  contact: opt(200),
  status: z.enum(RECOMMENDER_STATUSES),
  note: opt(1000),
});
export type RecommenderInput = z.infer<typeof RecommenderSchema>;

export const DocumentUploadSchema = z.strictObject({
  file_name: nonEmpty(200),
  mime_type: z.enum(PROOF_MIME_TYPES),
  size: z.int().positive().max(DOC_MAX_BYTES, "file is larger than 10 MB"),
});

export const DocumentSaveSchema = z.strictObject({
  kind: z.enum(DOCUMENT_KINDS),
  title: nonEmpty(200),
  path: z.string().regex(/^[0-9a-f-]{36}\/[0-9a-f-]{36}\.(pdf|jpg|png|webp)$/),
  file_name: opt(200),
});

/** Words in an essay: what application portals count (sequences of non-space characters). */
export function countWords(text: string): number {
  return text.trim() ? text.trim().split(/\s+/).length : 0;
}
