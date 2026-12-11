import "server-only";
import { applicantDataOf, type ApplicantData } from "./applicant";
import { countryName, formatDate } from "./format";
import { achievementsOf } from "./portfolio";
import { checkRequirements, type ItemStatus, type PrepInput, type PrepItem } from "./prepare";
import type { Requirements } from "./schemas/requirements";
import { todayInTashkent } from "./schemas/common";
import { translator } from "./translator";
import { type Locale, type PublicOpportunity, tr } from "./types";

/**
 * Everything the "Prepare the application" screen shows, already in the user's language,
 * so the site page and the Mini App render the same thing from one place.
 */

export interface PrepRow {
  status: ItemStatus;
  title: string;
  detail: string | null;
  /** Where in "Data for applications" to fix it (section anchor), or the portfolio. */
  fix: "personal" | "tests" | "essays" | "recommenders" | "documents" | "portfolio" | null;
}

export const testName = (t: ReturnType<typeof translator>, test: string, name?: string | null) => (test === "other" && name ? name : t(`testKind.${test}`));

/** Requirement lines without a student's data: for the public opportunity page. */
export function requirementLines(req: Requirements, locale: Locale): string[] {
  const t = translator(locale);
  const opts = (o: Requirements["tests"][number]) =>
    o.any_of.map((x) => (x.min === null ? testName(t, x.test) : t("prepare.optionMin", { test: testName(t, x.test), min: x.min }))).join(` ${t("prepare.or")} `);
  return [
    ...req.tests.map((x) => `${t(x.required ? "prepare.test" : "prepare.testOptional")}: ${opts(x)}`),
    ...req.documents.map((d) => t(`reqDoc.${d}`)),
    ...req.essays.map((e, i) => `${t("prepare.essay", { n: i + 1 })}${e.max_words ? ` (${t("prepare.maxWords", { n: e.max_words })})` : ""}: ${tr(e.prompt, locale)}`),
    ...(req.recommendations ? [t("prepare.recommendations", { n: req.recommendations })] : []),
  ];
}

function row(item: PrepItem, req: Requirements, locale: Locale): PrepRow {
  const t = translator(locale);
  switch (item.kind) {
    case "test": {
      const req0 = { any_of: item.options, required: item.status !== "optional" };
      const title = `${t(req0.required ? "prepare.test" : "prepare.testOptional")}: ${item.options
        .map((x) => (x.min === null ? testName(t, x.test) : t("prepare.optionMin", { test: testName(t, x.test), min: x.min })))
        .join(` ${t("prepare.or")} `)}`;
      const detail = item.have ? t("prepare.yourScore", { test: testName(t, item.have.test, item.have.test_name), score: item.have.score }) : null;
      return { status: item.status, title, detail, fix: item.status === "ok" ? null : "tests" };
    }
    case "document": {
      const fix = ({ transcript: "documents", passport: "personal", cv: "portfolio", portfolio: "portfolio", motivation_letter: "essays" } as const)[item.doc as string] ?? null;
      return { status: item.status, title: t(`reqDoc.${item.doc}`), detail: null, fix: item.status === "missing" ? fix : null };
    }
    case "essay": {
      const e = req.essays[item.index]!;
      const head = `${t("prepare.essay", { n: item.index + 1 })}${e.max_words ? ` · ${t("prepare.maxWords", { n: e.max_words })}` : ""}`;
      const drafts = item.matches.length
        ? item.matches.map((m) => `«${m.title}» — ${e.max_words ? t("prepare.wordsOf", { words: m.words, max: e.max_words }) : t("applicant.words", { n: m.words })}`).join("; ")
        : t("prepare.noMatch");
      return { status: item.status, title: `${head}: ${tr(e.prompt, locale)}`, detail: drafts, fix: item.status === "ok" ? null : "essays" };
    }
    case "recommendations":
      return {
        status: item.status,
        title: t("prepare.recommendations", { n: item.need }),
        detail: t("prepare.recsHave", { received: item.received, asked: item.asked }),
        fix: item.status === "ok" ? null : "recommenders",
      };
  }
}

/** "Data for applications" in the shape checkRequirements wants (also used by the plan). */
export function prepInputOf(data: ApplicantData, achievements: number): PrepInput {
  const p = data.profile;
  return {
    hasLegalName: !!(p.legal_first_name && p.legal_last_name && p.citizenship),
    tests: data.tests,
    essays: data.essays,
    recommenders: data.recommenders,
    documentKinds: data.documents.map((d) => d.kind),
    achievements,
  };
}

export async function prepareView(userId: string, o: PublicOpportunity, locale: Locale) {
  const t = translator(locale);
  const [data, achievements] = await Promise.all([applicantDataOf(userId), achievementsOf(userId)]);
  const p = data.profile;
  const req = o.requirements;
  const check = req
    ? checkRequirements(req, prepInputOf(data, achievements.length), o.application_deadline, todayInTashkent())
    : null;

  const name = [p.legal_first_name, p.legal_last_name].filter(Boolean).join(" ") || null;
  const fields: [string, string | null][] = [
    [t("prepare.fullName"), name],
    [t("applicant.citizenship"), p.citizenship ? countryName(p.citizenship, locale) : null],
    [t("applicant.city"), p.city],
    [t("applicant.email"), p.contact_email],
    [t("applicant.phone"), p.contact_phone],
    [t("applicant.school"), p.school_name],
    [t("applicant.gradeAvg"), p.grade_avg === null ? null : String(p.grade_avg)],
    ...data.tests.map(
      (x) =>
        [
          testName(t, x.test, x.test_name),
          [String(x.score), x.sub_scores, x.taken_on && formatDate(x.taken_on, locale)].filter(Boolean).join(" · "),
        ] as [string, string],
    ),
  ];

  return {
    rows: check && req ? check.items.map((i) => row(i, req, locale)) : null,
    done: check?.done ?? 0,
    total: check?.total ?? 0,
    notes: req?.notes ? tr(req.notes, locale) : null,
    sources: o.requirements_sources,
    checkedOn: o.requirements_verified_at ? formatDate(o.requirements_verified_at, locale) : null,
    fields,
    achievements: achievements.map((a) => a.title),
  };
}
export type PrepareView = Awaited<ReturnType<typeof prepareView>>;
