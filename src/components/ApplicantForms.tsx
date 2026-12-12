"use client";

import { ProNote } from "./ProNote";
import { createClient } from "@supabase/supabase-js";
import { useLocale, useTranslations } from "next-intl";
import { useActionState, useRef, useState, useTransition } from "react";
import {
  reviewEssayAction,
  type ApplicantState,
  deleteAllDocuments,
  deleteApplicantItem,
  prepareDocumentUpload,
  saveApplicantProfile,
  saveDocument,
  saveEssay,
  saveRecommender,
  saveTestScore,
} from "@/app/actions/applicant";
import type { ApplicantData } from "@/lib/applicant";
import { DOC_MAX_BYTES, DOC_QUOTA_BYTES, DOCS_BUCKET, DOCUMENT_KINDS, ESSAY_TAGS, PROOF_MIME_TYPES, RECOMMENDER_STATUSES, TEST_KINDS } from "@/lib/constants";
import { countWords, GRADE_SUBJECTS, GRADE_YEARS } from "@/lib/schemas/applicant";
import { IconCheck, IconChevronDown, IconFile, IconPlus, IconTrash } from "./icons";
import { Block } from "./ProfileForm";

type T = ReturnType<typeof useTranslations>;

function Status({ state, pending, t }: { state: ApplicantState; pending: boolean; t: T }) {
  return (
    <span aria-live="polite" className="text-[14px] font-semibold">
      {state.ok && !pending && <span className="inline-flex items-center gap-1 text-open"><IconCheck className="size-4" /> {t("applicant.saved")}</span>}
      {state.error && (
        <span className="text-red-700">{["fileTooBig", "fileType", "quota"].includes(state.error) ? t(`applicant.${state.error}`) : t(`errors.${state.error}`)}</span>
      )}
    </span>
  );
}

function Field({ label, children, className = "" }: { label: string; children: React.ReactNode; className?: string }) {
  return (
    <label className={`block ${className}`}>
      <span className="label">{label}</span>
      {children}
    </label>
  );
}

function DeleteButton({ what, id, t }: { what: string; id: string; t: T }) {
  return (
    <form action={deleteApplicantItem} onSubmit={(e) => { if (!confirm(`${t("applicant.delete")}?`)) e.preventDefault(); }}>
      <input type="hidden" name="what" value={what} />
      <input type="hidden" name="id" value={id} />
      <button className="grid size-8 place-items-center rounded-full text-stone-400 hover:bg-red-50 hover:text-red-700" aria-label={t("applicant.delete")} title={t("applicant.delete")}>
        <IconTrash className="size-4" />
      </button>
    </form>
  );
}

/** A collapsible "Add …" panel; closes itself after a successful save. */
function AddPanel({ label, children }: { label: string; children: (close: () => void) => React.ReactNode }) {
  const ref = useRef<HTMLDetailsElement>(null);
  return (
    <details ref={ref} className="group mt-4 rounded-[18px] bg-stone-50 p-4">
      <summary className="flex cursor-pointer list-none items-center gap-2 text-[14px] font-extrabold text-brand-700 dark:text-brand-300 [&::-webkit-details-marker]:hidden">
        <span className="grid size-6 place-items-center rounded-full bg-brand-700 text-white"><IconPlus className="size-3.5" /></span>
        {label}
        <IconChevronDown className="ml-auto size-4 transition-transform group-open:rotate-180" />
      </summary>
      <div className="mt-4">{children(() => ref.current?.removeAttribute("open"))}</div>
    </details>
  );
}

function useSaved(action: (s: ApplicantState, fd: FormData) => Promise<ApplicantState>, onOk?: () => void) {
  return useActionState<ApplicantState, FormData>(async (prev, fd) => {
    const res = await action(prev, fd);
    if (res.ok) onOk?.();
    return res;
  }, {});
}

// ---------------------------------------------------------------------------
// 01–02: personal details and school (one form, one save button)
// ---------------------------------------------------------------------------
export function PersonalForm({ profile, countries }: { profile: ApplicantData["profile"]; countries: [string, string][] }) {
  const t = useTranslations();
  const [state, action, pending] = useSaved(saveApplicantProfile);
  return (
    <form action={action} className="space-y-4">
      <Block n="01" id="personal" title={t("applicant.personal")} hint={t("applicant.personalHint")}>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={t("applicant.firstName")}>
            <input name="legal_first_name" defaultValue={profile.legal_first_name ?? ""} pattern="[A-Za-z][A-Za-z' \-]*" maxLength={100} placeholder={t("applicant.latinHint")} autoComplete="given-name" className="input" />
          </Field>
          <Field label={t("applicant.lastName")}>
            <input name="legal_last_name" defaultValue={profile.legal_last_name ?? ""} pattern="[A-Za-z][A-Za-z' \-]*" maxLength={100} autoComplete="family-name" className="input" />
          </Field>
          <Field label={t("applicant.citizenship")}>
            <select name="citizenship" defaultValue={profile.citizenship ?? ""} className="input">
              <option value="">{t("profile.notSet")}</option>
              {countries.map(([c, l]) => <option key={c} value={c}>{l}</option>)}
            </select>
          </Field>
          <Field label={t("applicant.city")}>
            <input name="city" defaultValue={profile.city ?? ""} maxLength={100} autoComplete="address-level2" className="input" />
          </Field>
          <Field label={t("applicant.email")}>
            <input type="email" name="contact_email" defaultValue={profile.contact_email ?? ""} maxLength={254} autoComplete="email" className="input" />
          </Field>
          <Field label={t("applicant.phone")}>
            <input type="tel" name="contact_phone" defaultValue={profile.contact_phone ?? ""} pattern="\+?[0-9 ()\-]{5,20}" autoComplete="tel" className="input" />
          </Field>
        </div>
      </Block>

      <Block n="02" id="study" title={t("applicant.study")} hint={t("applicant.studyHint")}>
        <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_160px]">
          <Field label={t("applicant.school")}>
            <input name="school_name" defaultValue={profile.school_name ?? ""} maxLength={200} className="input" />
          </Field>
          <Field label={t("applicant.gradeAvg")}>
            <input name="grade_avg" type="number" min={1} max={5} step={0.01} defaultValue={profile.grade_avg ?? ""} className="input" />
          </Field>
        </div>
        <p className="label mt-5">{t("applicant.grades")}</p>
        <div className="overflow-x-auto rounded-[16px] ring-1 ring-stone-900/[0.08]">
          <table className="w-full text-[14px]">
            <thead className="bg-stone-50 text-left text-[12px] font-bold text-muted">
              <tr>
                <th className="px-3 py-2" />
                {GRADE_YEARS.map((y) => <th key={y} className="px-2 py-2 text-center">{t("applicant.gradeCol", { n: y })}</th>)}
              </tr>
            </thead>
            <tbody>
              {GRADE_SUBJECTS.map((s) => (
                <tr key={s} className="border-t border-stone-900/[0.06]">
                  <th scope="row" className="px-2 py-1.5 sm:px-3 text-left font-semibold text-ink">{t(`subject.${s}`)}</th>
                  {GRADE_YEARS.map((y) => (
                    <td key={y} className="px-1 py-1.5 text-center sm:px-2">
                      <input
                        name={`g_${y}_${s}`}
                        type="number"
                        min={1}
                        max={5}
                        step={1}
                        defaultValue={profile.grades[y]?.[s] ?? ""}
                        aria-label={`${t(`subject.${s}`)}, ${t("applicant.gradeCol", { n: y })}`}
                        className="input mx-auto w-12 px-1 py-1.5 text-center tabular-nums sm:w-16"
                      />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Block>

      <div className="sticky bottom-3 z-10 flex items-center gap-3 rounded-[20px] bg-surface/90 p-3 shadow-[0_20px_40px_-20px_rgb(15_31_25/0.35),0_0_0_1px_rgb(15_31_25/0.06)] backdrop-blur">
        <button className="btn-primary h-12 rounded-[14px] px-7 text-[15px]" disabled={pending}>{t("applicant.save")}</button>
        <Status state={state} pending={pending} t={t} />
      </div>
    </form>
  );
}

// ---------------------------------------------------------------------------
// 03: language certificates and tests
// ---------------------------------------------------------------------------
function TestForm({ onDone }: { onDone: () => void }) {
  const t = useTranslations();
  const form = useRef<HTMLFormElement>(null);
  const [test, setTest] = useState("ielts");
  const [state, action, pending] = useSaved(saveTestScore, () => { form.current?.reset(); setTest("ielts"); onDone(); });
  return (
    <form ref={form} action={action} className="grid gap-3 sm:grid-cols-3">
      <Field label={t("applicant.test")}>
        <select name="test" value={test} onChange={(e) => setTest(e.target.value)} className="input">
          {TEST_KINDS.map((k) => <option key={k} value={k}>{t(`testKind.${k}`)}</option>)}
        </select>
      </Field>
      {test === "other" && (
        <Field label={t("applicant.testName")}>
          <input name="test_name" required maxLength={100} className="input" />
        </Field>
      )}
      <Field label={t("applicant.score")}>
        <input name="score" type="number" required min={0} max={1600} step="any" className="input" />
      </Field>
      <Field label={t("applicant.subScores")}>
        <input name="sub_scores" maxLength={200} placeholder={t("applicant.subScoresPh")} className="input" />
      </Field>
      <Field label={t("applicant.takenOn")}>
        <input name="taken_on" type="date" className="input" />
      </Field>
      <Field label={t("applicant.validUntil")}>
        <input name="valid_until" type="date" className="input" />
      </Field>
      <div className="flex items-center gap-3 sm:col-span-3">
        <button className="btn-primary rounded-[14px]" disabled={pending}>{t("applicant.add")}</button>
        <Status state={state} pending={pending} t={t} />
      </div>
    </form>
  );
}

export function TestsBlock({ tests, today, dates }: { tests: ApplicantData["tests"]; today: string; dates: Record<string, string> }) {
  const t = useTranslations();
  return (
    <Block n="03" id="tests" title={t("applicant.tests")} hint={t("applicant.testsHint")}>
      {tests.length === 0 ? <p className="text-[14px] text-muted">{t("applicant.empty")}</p> : (
        <ul className="divide-y divide-stone-900/[0.06]">
          {tests.map((x) => {
            const expired = !!x.valid_until && x.valid_until < today;
            return (
              <li key={x.id} className="flex items-center gap-3 py-3">
                <span className="grid h-12 min-w-14 place-items-center rounded-[14px] bg-brand-50 px-2 text-[18px] font-extrabold text-brand-700 dark:text-brand-300 tabular-nums">{x.score}</span>
                <div className="min-w-0 flex-1">
                  <p className="font-extrabold text-ink">{x.test === "other" ? x.test_name : t(`testKind.${x.test}`)}</p>
                  <p className="text-[13px] text-muted">
                    {[x.sub_scores, x.taken_on && dates[x.taken_on], x.valid_until && `${t("applicant.validUntil")} ${dates[x.valid_until]}`].filter(Boolean).join(" · ")}
                  </p>
                </div>
                {expired && <span className="rounded-full bg-urgent-soft px-2.5 py-1 text-[12px] font-bold text-urgent">{t("applicant.expired")}</span>}
                <DeleteButton what="test" id={x.id} t={t} />
              </li>
            );
          })}
        </ul>
      )}
      <AddPanel label={t("applicant.addTest")}>{(close) => <TestForm onDone={close} />}</AddPanel>
    </Block>
  );
}

// ---------------------------------------------------------------------------
// 04: essay drafts with tags and versions
// ---------------------------------------------------------------------------
function EssayForm({ essay, onDone }: { essay?: ApplicantData["essays"][number]; onDone?: () => void }) {
  const t = useTranslations();
  const form = useRef<HTMLFormElement>(null);
  const [words, setWords] = useState(essay?.words ?? 0);
  const [state, action, pending] = useSaved(saveEssay, () => { if (!essay) { form.current?.reset(); setWords(0); } onDone?.(); });
  return (
    <form ref={form} action={action} className="space-y-3">
      {essay && <input type="hidden" name="id" value={essay.id} />}
      <Field label={t("applicant.essayTitle")}>
        <input name="title" required maxLength={200} defaultValue={essay?.title ?? ""} className="input" />
      </Field>
      <div className="flex flex-wrap gap-2">
        {ESSAY_TAGS.map((g) => (
          <label key={g} className="inline-flex cursor-pointer items-center rounded-full bg-surface px-3 py-1.5 text-[13px] font-semibold text-ink shadow-[0_0_0_1px_rgb(15_31_25/0.1)] select-none has-checked:bg-brand-700 has-checked:text-white has-focus-visible:ring-2 has-focus-visible:ring-brand-500">
            <input type="checkbox" name="tags" value={g} defaultChecked={essay?.tags.includes(g)} className="sr-only" />
            {t(`essayTag.${g}`)}
          </label>
        ))}
      </div>
      <Field label={t("applicant.essayBody")}>
        <textarea name="body" rows={10} maxLength={20000} defaultValue={essay?.body ?? ""} onChange={(e) => setWords(countWords(e.target.value))} className="input leading-relaxed" />
      </Field>
      <div className="flex items-center gap-3">
        <button className="btn-primary rounded-[14px]" disabled={pending}>{t("applicant.save")}</button>
        <span className="text-[13px] font-semibold text-muted tabular-nums">{t("applicant.words", { n: words })}</span>
        <Status state={state} pending={pending} t={t} />
      </div>
    </form>
  );
}

/** Essay helper (stage 8): feedback on the latest saved version, never a rewrite. */
function EssayReview({ id }: { id: string }) {
  const t = useTranslations("applicant");
  const [state, action, pending] = useActionState(reviewEssayAction, null);
  return (
    <details className="mt-4 rounded-[14px] bg-brand-50 p-3">
      <summary className="cursor-pointer text-[13px] font-bold text-brand-700 dark:text-brand-300">{t("review")}</summary>
      <form action={action} className="mt-2 space-y-2">
        <input type="hidden" name="id" value={id} />
        <input name="question" maxLength={1000} placeholder={t("reviewQuestion")} className="input" />
        <p className="text-[12px] text-muted">{t("reviewHint")}</p>
        <button className="btn-secondary h-10" disabled={pending}>{pending ? t("reviewWait") : t("reviewGo")}</button>
      </form>
      {state?.error === "pro" ? <ProNote url={state.proUrl ?? null} /> : state?.error && <p className="mt-2 text-[13px] font-semibold text-urgent">{t(`reviewError.${state.error}`)}</p>}
      {state?.text && <div className="prose-text mt-3 rounded-[12px] bg-surface p-3 text-[14px] whitespace-pre-line">{state.text}</div>}
    </details>
  );
}

export function EssaysBlock({ essays, dates }: { essays: ApplicantData["essays"]; dates: Record<string, string> }) {
  const t = useTranslations();
  return (
    <Block n="04" id="essays" title={t("applicant.essays")} hint={t("applicant.essaysHint")}>
      {essays.length === 0 ? <p className="text-[14px] text-muted">{t("applicant.empty")}</p> : (
        <ul className="space-y-2">
          {essays.map((e) => (
            <li key={e.id}>
              <details className="group rounded-[18px] ring-1 ring-stone-900/[0.08] open:bg-stone-50">
                <summary className="flex cursor-pointer list-none items-center gap-3 p-3.5 [&::-webkit-details-marker]:hidden">
                  <IconFile className="size-5 shrink-0 text-brand-700 dark:text-brand-300" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-extrabold text-ink">{e.title}</span>
                    <span className="block text-[12px] text-muted">
                      {[t("applicant.words", { n: e.words }), t("applicant.versions", { n: e.versions.length }), ...e.tags.map((g) => t(`essayTag.${g}`))].join(" · ")}
                    </span>
                  </span>
                  <IconChevronDown className="size-4 shrink-0 text-muted transition-transform group-open:rotate-180" />
                </summary>
                <div className="px-3.5 pb-4">
                  <EssayForm essay={e} />
                  <EssayReview id={e.id} />
                  {e.versions.length > 1 && (
                    <details className="mt-4">
                      <summary className="cursor-pointer text-[13px] font-bold text-brand-700 dark:text-brand-300">{t("applicant.history")}</summary>
                      <ol className="mt-2 space-y-2">
                        {e.versions.slice(1).map((v) => (
                          <li key={v.id} className="rounded-[14px] bg-surface p-3 text-[13px]">
                            <p className="font-semibold text-muted">{dates[v.created_at]} · {t("applicant.words", { n: v.words })}</p>
                            <p className="prose-text mt-1 line-clamp-6">{v.body}</p>
                          </li>
                        ))}
                      </ol>
                    </details>
                  )}
                  <div className="mt-3 flex justify-end"><DeleteButton what="essay" id={e.id} t={t} /></div>
                </div>
              </details>
            </li>
          ))}
        </ul>
      )}
      <AddPanel label={t("applicant.newEssay")}>{(close) => <EssayForm onDone={close} />}</AddPanel>
    </Block>
  );
}

// ---------------------------------------------------------------------------
// 05: recommenders
// ---------------------------------------------------------------------------
function RecommenderForm({ r, onDone }: { r?: ApplicantData["recommenders"][number]; onDone: () => void }) {
  const t = useTranslations();
  const form = useRef<HTMLFormElement>(null);
  const [state, action, pending] = useSaved(saveRecommender, () => { if (!r) form.current?.reset(); onDone(); });
  return (
    <form ref={form} action={action} className="grid gap-3 sm:grid-cols-2">
      {r && <input type="hidden" name="id" value={r.id} />}
      <Field label={t("applicant.name")}><input name="name" required maxLength={200} defaultValue={r?.name ?? ""} className="input" /></Field>
      <Field label={t("applicant.position")}><input name="position" maxLength={200} defaultValue={r?.position ?? ""} placeholder={t("applicant.positionPh")} className="input" /></Field>
      <Field label={t("applicant.contact")}><input name="contact" maxLength={200} defaultValue={r?.contact ?? ""} className="input" /></Field>
      <Field label={t("applicant.status")}>
        <select name="status" defaultValue={r?.status ?? "planned"} className="input">
          {RECOMMENDER_STATUSES.map((s) => <option key={s} value={s}>{t(`recommenderStatus.${s}`)}</option>)}
        </select>
      </Field>
      <Field label={t("applicant.note")} className="sm:col-span-2"><input name="note" maxLength={1000} defaultValue={r?.note ?? ""} className="input" /></Field>
      <div className="flex items-center gap-3 sm:col-span-2">
        <button className="btn-primary rounded-[14px]" disabled={pending}>{r ? t("applicant.save") : t("applicant.add")}</button>
        <Status state={state} pending={pending} t={t} />
      </div>
    </form>
  );
}

const REC_TONE: Record<string, string> = { planned: "bg-stone-100 text-stone-600", asked: "bg-contest-soft text-contest", received: "bg-open-soft text-open" };

function RecommenderItem({ r }: { r: ApplicantData["recommenders"][number] }) {
  const t = useTranslations();
  const [editing, setEditing] = useState(false);
  if (editing) return <li className="py-3"><RecommenderForm r={r} onDone={() => setEditing(false)} /></li>;
  return (
    <li className="flex flex-wrap items-center gap-x-3 gap-y-1 py-3">
      <div className="min-w-[10rem] flex-1">
        <p className="font-extrabold text-ink">{r.name}</p>
        <p className="text-[13px] text-muted">{[r.position, r.contact, r.note].filter(Boolean).join(" · ")}</p>
      </div>
      <span className={`rounded-full px-2.5 py-1 text-[12px] font-bold ${REC_TONE[r.status]}`}>{t(`recommenderStatus.${r.status}`)}</span>
      <button onClick={() => setEditing(true)} className="rounded-full px-3 py-1 text-[13px] font-bold text-brand-700 dark:text-brand-300 hover:bg-brand-50">{t("applicant.edit")}</button>
      <DeleteButton what="recommender" id={r.id} t={t} />
    </li>
  );
}

export function RecommendersBlock({ recommenders }: { recommenders: ApplicantData["recommenders"] }) {
  const t = useTranslations();
  return (
    <Block n="05" id="recommenders" title={t("applicant.recommenders")} hint={t("applicant.recommendersHint")}>
      {recommenders.length === 0 ? <p className="text-[14px] text-muted">{t("applicant.empty")}</p> : (
        <ul className="divide-y divide-stone-900/[0.06]">{recommenders.map((r) => <RecommenderItem key={r.id} r={r} />)}</ul>
      )}
      <AddPanel label={t("applicant.addRecommender")}>{(close) => <RecommenderForm onDone={close} />}</AddPanel>
    </Block>
  );
}

// ---------------------------------------------------------------------------
// 06: documents (private bucket, signed URLs only)
// ---------------------------------------------------------------------------
const mb = (b: number) => (b / 1024 / 1024).toFixed(1).replace(/\.0$/, "");
/** "120 KB" / "3.4 MB" in the page's language. */
const fileSize = (b: number, locale: string) =>
  new Intl.NumberFormat(locale, { style: "unit", unit: b < 1024 * 1024 ? "kilobyte" : "megabyte", maximumFractionDigits: 1 }).format(b < 1024 * 1024 ? Math.max(1, Math.round(b / 1024)) : b / 1024 / 1024);

function DocumentForm({ onDone }: { onDone: () => void }) {
  const t = useTranslations();
  const form = useRef<HTMLFormElement>(null);
  const [kind, setKind] = useState("transcript");
  const [state, setState] = useState<ApplicantState>({});
  const [pending, start] = useTransition();

  async function submit(fd: FormData) {
    const file = fd.get("file");
    if (!(file instanceof File) || file.size === 0) return setState({ error: "invalid" });
    if (file.size > DOC_MAX_BYTES) return setState({ error: "fileTooBig" });
    if (!(PROOF_MIME_TYPES as readonly string[]).includes(file.type)) return setState({ error: "fileType" });
    if (kind === "passport" && !confirm(t("applicant.passportWarn"))) return;
    const prep = await prepareDocumentUpload({ file_name: file.name, mime_type: file.type, size: file.size });
    if ("error" in prep) return setState({ error: prep.error });
    const sb = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, { auth: { persistSession: false } });
    const { error } = await sb.storage.from(DOCS_BUCKET).uploadToSignedUrl(prep.path, prep.token, file, { contentType: file.type });
    if (error) return setState({ error: "generic" });
    const res = await saveDocument({ kind, title: String(fd.get("title") ?? ""), path: prep.path, file_name: file.name });
    setState(res);
    if (res.ok) {
      form.current?.reset();
      setKind("transcript");
      onDone();
    }
  }

  return (
    <form ref={form} onSubmit={(e) => { e.preventDefault(); const fd = new FormData(e.currentTarget); start(() => submit(fd)); }} className="grid gap-3 sm:grid-cols-2">
      <Field label={t("applicant.kind")}>
        <select value={kind} onChange={(e) => setKind(e.target.value)} className="input">
          {DOCUMENT_KINDS.map((k) => <option key={k} value={k}>{t(`documentKind.${k}`)}</option>)}
        </select>
      </Field>
      <Field label={t("applicant.docTitle")}>
        <input name="title" required maxLength={200} placeholder={t("applicant.docTitlePh")} className="input" />
      </Field>
      {kind === "passport" && <p className="rounded-[14px] bg-contest-soft px-3.5 py-2.5 text-[13px] font-semibold text-contest sm:col-span-2">{t("applicant.passportNote")}</p>}
      <Field label={t("applicant.file")} className="sm:col-span-2">
        <input type="file" name="file" required accept={PROOF_MIME_TYPES.join(",")} className="block w-full rounded-[14px] border-2 border-dashed border-stone-900/10 bg-surface p-2 text-[13px] text-muted file:mr-3 file:rounded-[10px] file:border-0 file:bg-brand-50 file:px-3 file:py-2 file:font-bold file:text-brand-700" />
      </Field>
      <div className="flex items-center gap-3 sm:col-span-2">
        <button className="btn-primary rounded-[14px]" disabled={pending}>{t("applicant.upload")}</button>
        <Status state={state} pending={pending} t={t} />
      </div>
    </form>
  );
}

export function DocumentsBlock({ documents, usedBytes, quotaBytes = DOC_QUOTA_BYTES }: { documents: ApplicantData["documents"]; usedBytes: number; quotaBytes?: number }) {
  const t = useTranslations();
  const locale = useLocale();
  const [delState, delAction, deleting] = useActionState<ApplicantState, FormData>(deleteAllDocuments, {});
  const pct = Math.min(100, Math.round((usedBytes / quotaBytes) * 100));
  return (
    <Block n="06" id="documents" title={t("applicant.documents")} hint={t("applicant.documentsHint")}>
      <div className="mb-4">
        <div className="flex justify-between text-[12px] font-bold text-muted">
          <span>{t("applicant.used", { used: mb(usedBytes), total: mb(quotaBytes) })}</span>
          <span className="tabular-nums">{pct}%</span>
        </div>
        <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-stone-100"><div className={`h-full rounded-full ${pct > 90 ? "bg-urgent" : "bg-brand-500"}`} style={{ width: `${pct}%` }} /></div>
      </div>
      {documents.length === 0 ? <p className="text-[14px] text-muted">{t("applicant.empty")}</p> : (
        <ul className="divide-y divide-stone-900/[0.06]">
          {documents.map((d) => (
            <li key={d.id} className="flex items-center gap-3 py-3">
              <span className="grid size-10 shrink-0 place-items-center rounded-[12px] bg-scholarship-soft text-scholarship"><IconFile className="size-5" /></span>
              <a href={`/api/documents/${d.id}`} target="_blank" rel="noopener" className="min-w-0 flex-1 hover:underline">
                <span className="block truncate font-extrabold text-ink">{d.title}</span>
                <span className="block truncate text-[12px] text-muted">{t(`documentKind.${d.kind}`)} · {d.file_name} · {fileSize(d.size_bytes, locale)}</span>
              </a>
              <DeleteButton what="document" id={d.id} t={t} />
            </li>
          ))}
        </ul>
      )}
      <AddPanel label={t("applicant.upload")}>{(close) => <DocumentForm onDone={close} />}</AddPanel>

      {documents.length > 0 && (
        <details className="group mt-6 rounded-[18px] border-2 border-dashed border-red-200 p-4">
          <summary className="flex cursor-pointer list-none items-center gap-2 text-[14px] font-extrabold text-red-800 [&::-webkit-details-marker]:hidden">
            <IconTrash className="size-4" /> {t("applicant.deleteAll")}
            <IconChevronDown className="ml-auto size-4 transition-transform group-open:rotate-180" />
          </summary>
          <p className="mt-3 text-[13px] text-muted">{t("applicant.deleteAllText")}</p>
          <form action={delAction} className="mt-3 flex flex-col gap-2 sm:flex-row">
            <input name="confirm" placeholder="DELETE" autoComplete="off" className="input sm:max-w-48" aria-label={t("applicant.deleteConfirm")} />
            <button className="btn-danger rounded-[14px]" disabled={deleting}>{t("applicant.deleteAll")}</button>
          </form>
          {delState.error && <p className="mt-2 text-sm text-red-700">{t(`errors.${delState.error}`)}</p>}
        </details>
      )}
    </Block>
  );
}
