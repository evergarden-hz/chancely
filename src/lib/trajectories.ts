import { z } from "zod";
import { TEST_KINDS } from "./constants";
import { localizedText } from "./schemas/common";

/**
 * Ready-made trajectories (v2 stage 4). Pure: the pages, the admin editor and the seed check
 * go through here (tests/trajectories.test.ts).
 */

/** Half-years: 10_1 = Sep–Dec of grade 10, 10_2 = Jan–Aug of grade 10, and so on. */
export const TERMS = ["10_1", "10_2", "11_1", "11_2"] as const;
export type Term = (typeof TERMS)[number];

export const TrajectoryStepSchema = z.union([
  z.strictObject({ term: z.enum(TERMS), opp: z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/) }),
  z.strictObject({ term: z.enum(TERMS), exam: z.enum(TEST_KINDS).exclude(["other"]) }),
  z.strictObject({ term: z.enum(TERMS), note: localizedText(400) }),
]);
export type TrajectoryStep = z.infer<typeof TrajectoryStepSchema>;

export const TrajectorySchema = z.strictObject({
  slug: z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/).max(60),
  sort: z.int().min(0).max(1000).default(100),
  title: localizedText(120),
  summary: localizedText(400),
  steps: z.array(TrajectoryStepSchema).min(1).max(40),
  varies_by_year: z.boolean().default(false),
  status: z.enum(["published", "draft", "archived"]).default("published"),
});
export type TrajectoryInput = z.output<typeof TrajectorySchema>;

/**
 * Index in TERMS of the half-year the student is in now (the school year starts in September).
 * Below grade 10 everything is ahead (0); after grade 11, nothing is (4). Unknown grade: 0.
 */
export function currentTermIndex(grade: number | null, today: string): number {
  if (grade === null || grade < 10) return 0;
  if (grade > 11) return TERMS.length;
  const autumn = Number(today.slice(5, 7)) >= 9;
  return (grade - 10) * 2 + (autumn ? 0 : 1);
}

/** Steps from the current half-year on: what "Add to my plan" adds. */
export const remainingSteps = (steps: TrajectoryStep[], fromIndex: number) => steps.filter((s) => TERMS.indexOf(s.term) >= fromIndex);
