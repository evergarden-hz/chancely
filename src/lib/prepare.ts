import type { REQUIRED_DOCUMENTS } from "./constants";
import type { Requirements } from "./schemas/requirements";

/**
 * "Prepare the application" (v2 §1b): the programme's requirements against what the student
 * has in "Data for applications". Pure, so the site and the Mini App show the same answer.
 */

export type ItemStatus = "ok" | "missing" | "low" | "expired" | "over" | "partial" | "manual" | "optional";

export interface PrepTest { test: string; test_name: string | null; score: number; valid_until: string | null }
export interface PrepEssay { id: string; title: string; tags: string[]; words: number }
export interface PrepInput {
  hasLegalName: boolean;
  tests: PrepTest[];
  essays: PrepEssay[];
  recommenders: { status: string }[];
  documentKinds: string[];
  achievements: number;
}

export type PrepItem =
  | { kind: "test"; status: ItemStatus; options: { test: string; min: number | null }[]; have: PrepTest | null }
  | { kind: "document"; status: ItemStatus; doc: (typeof REQUIRED_DOCUMENTS)[number] }
  | { kind: "essay"; status: ItemStatus; index: number; maxWords: number | null; matches: (PrepEssay & { over: boolean })[] }
  | { kind: "recommendations"; status: ItemStatus; need: number; received: number; asked: number };

const DONE: ItemStatus[] = ["ok", "manual", "optional"];

/** A score counts if it reaches the minimum and is still valid on the deadline (or today if none). */
function testItem(req: Requirements["tests"][number], tests: PrepTest[], onDate: string): PrepItem {
  const relevant = tests.filter((t) => req.any_of.some((o) => o.test === t.test));
  const meets = (t: PrepTest) => req.any_of.some((o) => o.test === t.test && (o.min === null || t.score >= o.min));
  const valid = (t: PrepTest) => !t.valid_until || t.valid_until >= onDate;
  const best = relevant.find((t) => meets(t) && valid(t)) ?? relevant.find(meets) ?? relevant[0] ?? null;
  let status: ItemStatus = "missing";
  if (best) status = !meets(best) ? "low" : !valid(best) ? "expired" : "ok";
  if (status === "missing" && !req.required) status = "optional";
  return { kind: "test", status, options: req.any_of, have: best };
}

function documentItem(doc: (typeof REQUIRED_DOCUMENTS)[number], a: PrepInput): PrepItem {
  const has: Partial<Record<typeof doc, boolean>> = {
    transcript: a.documentKinds.includes("transcript"),
    // The passport scan is optional by design: the data (Latin name, citizenship) is what forms ask for.
    passport: a.hasLegalName,
    cv: a.achievements > 0,
    portfolio: a.achievements > 0,
    motivation_letter: a.essays.length > 0,
  };
  const status: ItemStatus = doc in has ? (has[doc] ? "ok" : "missing") : "manual";
  return { kind: "document", status, doc };
}

function essayItem(req: Requirements["essays"][number], index: number, essays: PrepEssay[]): PrepItem {
  // A prompt without tags (e.g. "3 things about you") only takes drafts the student tagged "other".
  const tags: readonly string[] = req.tags.length ? req.tags : ["other"];
  const fit = essays.filter((e) => e.tags.some((t) => tags.includes(t)));
  const matches = fit.map((e) => ({ ...e, over: req.max_words !== null && e.words > req.max_words }));
  const status: ItemStatus = !matches.length ? "missing" : matches.some((m) => !m.over && m.words > 0) ? "ok" : "over";
  return { kind: "essay", status, index, maxWords: req.max_words, matches };
}

export function checkRequirements(req: Requirements, a: PrepInput, deadline: string | null, today: string) {
  const onDate = deadline && deadline > today ? deadline : today;
  const received = a.recommenders.filter((r) => r.status === "received").length;
  const asked = a.recommenders.filter((r) => r.status === "asked").length;
  const items: PrepItem[] = [
    ...req.tests.map((t) => testItem(t, a.tests, onDate)),
    ...req.documents.map((d) => documentItem(d, a)),
    ...req.essays.map((e, i) => essayItem(e, i, a.essays)),
    ...(req.recommendations > 0
      ? [{
          kind: "recommendations" as const,
          need: req.recommendations,
          received,
          asked,
          status: (received >= req.recommendations ? "ok" : received + asked >= req.recommendations ? "partial" : "missing") as ItemStatus,
        }]
      : []),
  ];
  // "manual" items (photo, financial documents...) are on the student; they don't count as gaps.
  const counted = items.filter((i) => i.status !== "manual" && i.status !== "optional");
  return { items, done: counted.filter((i) => DONE.includes(i.status)).length, total: counted.length };
}
