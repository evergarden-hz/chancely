/**
 * Turns a free-text query into PostgREST filters for the catalogue, the bot and the Mini App.
 * Uzbek and Russian change word endings a lot ("физика" / "по физике", "maktab" / "maktabda"),
 * so long words are cut to a stem, and words that name a subject or a type also match by category.
 */
import en from "../../messages/en.json";
import ru from "../../messages/ru.json";
import uz from "../../messages/uz.json";
import { GOAL_TYPES } from "./matching";
import type { OpportunityType, Subject, UserGoal } from "./types";

const normalize = (s: string) =>
  s
    .toLowerCase()
    .replace(/[ʻʼ‘’`']/g, "")
    .replace(/[,()*%\\:"«»!?.;]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

/** Crude stemming: drop a short ending from long words. */
export function stem(word: string): string {
  if (word.length >= 7) return word.slice(0, -2);
  if (word.length >= 5) return word.slice(0, -1);
  return word;
}

const words = (s: string) => normalize(s).split(" ").filter((w) => w.length >= 2);

type Labelled<K extends string> = [K, string[]][];
const ALL = [uz, ru, en];
const SUBJECT_LABELS: Labelled<Subject> = Object.keys(uz.subject).map((k) => [k as Subject, ALL.map((m) => normalize((m.subject as Record<string, string>)[k]!))]);
const TYPE_LABELS: Labelled<OpportunityType> = Object.keys(uz.type).flatMap((k) => [
  [k as OpportunityType, ALL.flatMap((m) => [normalize((m.type as Record<string, string>)[k]!), normalize((m.typePlural as Record<string, string>)[k]!)])],
]);
const GOAL_LABELS: Labelled<UserGoal> = Object.keys(uz.goal).map((k) => [k as UserGoal, ALL.map((m) => normalize((m.goal as Record<string, string>)[k]!))]);

/** Every query word (as a stem of 3+ letters) starts some word of the label. */
function labelMatches(stems: string[], label: string): boolean {
  const lw = label.split(" ");
  return stems.length > 0 && stems.every((s) => s.length >= 3 && lw.some((w) => w.startsWith(s)));
}

export interface SearchPlan {
  /** ilike pattern for text columns, e.g. "*летн*шко*". */
  pattern: string;
  subjects: Subject[];
  types: OpportunityType[];
}

export function searchPlan(q: string): SearchPlan | null {
  const ws = words(q).slice(0, 5);
  if (!ws.length) return null;
  const stems = ws.map(stem);
  const subjects = SUBJECT_LABELS.filter(([, ls]) => ls.some((l) => labelMatches(stems, l))).map(([k]) => k);
  const types = new Set<OpportunityType>(TYPE_LABELS.filter(([, ls]) => ls.some((l) => labelMatches(stems, l))).map(([k]) => k));
  for (const [g, ls] of GOAL_LABELS) if (ls.some((l) => labelMatches(stems, l))) GOAL_TYPES[g].forEach((t) => types.add(t));
  return { pattern: `*${stems.join("*")}*`, subjects, types: [...types] };
}

const TEXT_COLUMNS = ["title->>uz", "title->>ru", "title->>en", "short_description->>uz", "short_description->>ru", "short_description->>en", "organizer", "slug"];

/** The `.or(...)` filter string for a query. */
export function searchOrFilter(plan: SearchPlan): string {
  return [
    ...TEXT_COLUMNS.map((c) => `${c}.ilike.${plan.pattern}`),
    ...plan.subjects.map((s) => `subjects.cs.{${s}}`),
    ...plan.types.map((t) => `type.eq.${t}`),
  ].join(",");
}
