"use client";

import { createClient } from "@supabase/supabase-js";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useFormatter, useTranslations } from "use-intl";
import { IconArrowRight, IconCheck, IconFile, IconPlus, IconTrash } from "@/components/icons";
import { DOC_MAX_BYTES, DOC_QUOTA_BYTES, DOCS_BUCKET, DOCUMENT_KINDS, ESSAY_TAGS, PROOF_MIME_TYPES, RECOMMENDER_STATUSES, TEST_KINDS } from "@/lib/constants";
import { countWords } from "@/lib/schemas/applicant";
import { alertDialog, confirmDialog, haptic, openLink } from "../telegram";
import { ApiError, useMainButton, useTma } from "../TmaRoot";
import { ErrorBox, ScreenTitle, Spinner, useApiData } from "../ui";

/**
 * "Data for applications" in the Mini App: the site's /apply-profile on a phone.
 * shortcut: the per-subject grades table and essay version history stay on the site (kept as they are on save).
 */

interface Profile {
  legal_first_name: string | null;
  legal_last_name: string | null;
  citizenship: string | null;
  city: string | null;
  contact_email: string | null;
  contact_phone: string | null;
  school_name: string | null;
  grade_avg: number | null;
  grades: Record<string, Record<string, number>>;
}
interface Test { id: string; test: string; test_name: string | null; score: number; sub_scores: string | null; taken_on: string | null; valid_until: string | null }
interface Essay { id: string; title: string; tags: string[]; body: string; words: number; versionCount: number }
interface Rec { id: string; name: string; position: string | null; contact: string | null; status: string; note: string | null }
interface Doc { id: string; kind: string; title: string; file_name: string | null; size_bytes: number }
interface Data {
  profile: Profile;
  tests: Test[];
  essays: Essay[];
  recommenders: Rec[];
  documents: Doc[];
  usedBytes: number;
  quotaBytes?: number;
  countries: [string, string][];
  dates: Record<string, string>;
  today: string;
  achievements: number;
}
type Form = { kind: "test" } | { kind: "essay"; item?: Essay } | { kind: "recommender"; item?: Rec } | { kind: "document" };

const PROFILE_FIELDS = ["legal_first_name", "legal_last_name", "citizenship", "city", "contact_email", "contact_phone", "school_name", "grade_avg"] as const;

function errorKey(e: unknown): string {
  if (e instanceof ApiError) {
    if (["fileTooBig", "fileType", "quota"].includes(e.code)) return `applicant.${e.code}`;
    return `errors.${["invalid", "rate"].includes(e.code) ? e.code : "generic"}`;
  }
  return e instanceof Error && e.message.includes(".") ? e.message : "tma.error";
}

export default function ApplyScreen() {
  const t = useTranslations();
  const format = useFormatter();
  const { api, setBackHandler } = useTma();
  const { data, error, loading, reload } = useApiData<Data>("/api/tma/applicant");
  const [draft, setDraft] = useState<Profile | null>(null);
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState<string | null>(null);
  const [form, setForm] = useState<Form | null>(null);
  const formRef = useRef<{ submit: () => void } | null>(null);
  const [formBusy, setFormBusy] = useState(false);

  useEffect(() => {
    if (data) setDraft(data.profile);
  }, [data]);

  useEffect(() => {
    setBackHandler(form ? () => setForm(null) : null);
    return () => setBackHandler(null);
  }, [form, setBackHandler]);

  const dirty = useMemo(() => !!data && !!draft && JSON.stringify(data.profile) !== JSON.stringify(draft), [data, draft]);

  async function call(action: string, body: { id?: string; data?: unknown } = {}) {
    return api<{ ok?: true; path?: string; token?: string }>("/api/tma/applicant", { method: "POST", body: { action, ...body } });
  }

  async function saveProfile() {
    if (!draft || saving) return;
    setSaving(true);
    setStatus(null);
    try {
      const out = Object.fromEntries(PROFILE_FIELDS.map((k) => {
        const v = draft[k];
        return [k, typeof v === "string" ? v.trim() || null : v];
      }));
      await call("profile", { data: { ...out, citizenship: (out.citizenship as string | null)?.toUpperCase() ?? null, grades: draft.grades } });
      await reload();
      setStatus("applicant.saved");
      haptic.success();
    } catch (e) {
      setStatus(errorKey(e));
      haptic.error();
    } finally {
      setSaving(false);
    }
  }

  async function remove(action: string, id: string) {
    if (!(await confirmDialog(t("tma.deleteConfirm")))) return;
    try {
      await call(action, { id });
      haptic.success();
      void reload();
    } catch {
      haptic.error();
    }
  }

  async function removeAllDocs() {
    if (!(await confirmDialog(t("applicant.deleteAllConfirm")))) return;
    try {
      await call("deleteAllDocuments");
      haptic.success();
      void reload();
    } catch {
      haptic.error();
      alertDialog(t("tma.error"));
    }
  }

  async function setRecStatus(r: Rec, s: string) {
    haptic.select();
    try {
      await call("recommender", { id: r.id, data: { name: r.name, position: r.position, contact: r.contact, note: r.note, status: s } });
      void reload();
    } catch {
      haptic.error();
    }
  }

  async function openDoc(id: string) {
    try {
      const { url } = await api<{ url: string }>(`/api/tma/applicant?doc=${id}`);
      openLink(url);
    } catch {
      alertDialog(t("tma.error"));
    }
  }

  useMainButton(
    form
      ? { text: form.kind === "document" ? t("applicant.upload") : t("applicant.save"), onClick: () => formRef.current?.submit(), progress: formBusy }
      : dirty
        ? { text: t("applicant.save"), onClick: () => void saveProfile(), progress: saving }
        : null,
  );

  if (error) return <ErrorBox onRetry={() => void reload()} />;
  if ((loading && !data) || !data || !draft) return <Spinner />;

  if (form) {
    return (
      <ItemForm
        form={form}
        data={data}
        bind={formRef}
        call={call}
        onBusy={setFormBusy}
        onDone={() => {
          setForm(null);
          void reload();
        }}
      />
    );
  }

  const set = (k: (typeof PROFILE_FIELDS)[number], v: string) => {
    setStatus(null);
    setDraft({ ...draft, [k]: k === "grade_avg" ? (v ? Number(v.replace(",", ".")) : null) : v || null });
  };
  const p = data.profile;
  const checks = [
    p.legal_first_name && p.legal_last_name && p.citizenship && p.contact_email,
    p.school_name && p.grade_avg,
    data.tests.length,
    data.essays.length,
    data.recommenders.length,
    data.documents.length,
    data.achievements,
  ];
  const pct = Math.round((checks.filter(Boolean).length / checks.length) * 100);
  const mb = (b: number) => (b / 1024 / 1024).toFixed(1).replace(/\.0$/, "");
  const size = (b: number) =>
    b < 1024 * 1024 ? format.number(Math.max(1, Math.round(b / 1024)), { style: "unit", unit: "kilobyte" }) : format.number(b / 1024 / 1024, { style: "unit", unit: "megabyte", maximumFractionDigits: 1 });
  const add = (label: string, f: Form) => (
    <button className="mt-3 flex items-center gap-2 text-[14px] font-bold text-tg-link" onClick={() => { haptic.select(); setForm(f); }}>
      <IconPlus className="size-4" /> {label}
    </button>
  );

  return (
    <div className="space-y-3">
      <ScreenTitle eyebrow={t("applicant.title")}>{t.rich("applicant.titleRich", { em: (c) => <em>{c}</em> })}</ScreenTitle>
      <p className="hint px-1 text-[13px]">{t("applicant.private")}</p>

      <div className="section flex items-center gap-3 p-4">
        <span className="text-[28px] font-extrabold tracking-[-0.04em] tabular-nums">{pct}%</span>
        <div className="min-w-0 flex-1">
          <p className="text-[12px] font-bold tracking-[0.06em] text-tg-hint uppercase">{t("applicant.filled")}</p>
          <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-tg-secondary">
            <div className="h-full rounded-full bg-accent" style={{ width: `${pct}%` }} />
          </div>
        </div>
      </div>

      <Block n="01" title={t("applicant.personal")} hint={t("applicant.personalHint")}>
        <div className="grid gap-3">
          <div className="grid grid-cols-2 items-end gap-2">
            <Field label={t("applicant.firstName")}>
              <input className="field" value={draft.legal_first_name ?? ""} onChange={(e) => set("legal_first_name", e.target.value)} placeholder={t("applicant.latinHint")} maxLength={100} autoComplete="given-name" />
            </Field>
            <Field label={t("applicant.lastName")}>
              <input className="field" value={draft.legal_last_name ?? ""} onChange={(e) => set("legal_last_name", e.target.value)} maxLength={100} autoComplete="family-name" />
            </Field>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <Field label={t("applicant.citizenship")}>
              <select className="field" value={draft.citizenship ?? ""} onChange={(e) => set("citizenship", e.target.value)}>
                <option value="">{t("profile.notSet")}</option>
                {data.countries.map(([c, l]) => <option key={c} value={c}>{l}</option>)}
              </select>
            </Field>
            <Field label={t("applicant.city")}>
              <input className="field" value={draft.city ?? ""} onChange={(e) => set("city", e.target.value)} maxLength={100} />
            </Field>
          </div>
          <Field label={t("applicant.email")}>
            <input className="field" type="email" value={draft.contact_email ?? ""} onChange={(e) => set("contact_email", e.target.value)} maxLength={254} autoComplete="email" />
          </Field>
          <Field label={t("applicant.phone")}>
            <input className="field" type="tel" value={draft.contact_phone ?? ""} onChange={(e) => set("contact_phone", e.target.value)} maxLength={20} autoComplete="tel" />
          </Field>
        </div>
      </Block>

      <Block n="02" title={t("applicant.study")}>
        <div className="grid grid-cols-[minmax(0,1fr)_96px] items-end gap-2">
          <Field label={t("applicant.school")}>
            <input className="field" value={draft.school_name ?? ""} onChange={(e) => set("school_name", e.target.value)} maxLength={200} />
          </Field>
          <Field label={t("applicant.gradeAvg")}>
            <input className="field" type="number" inputMode="decimal" min={1} max={5} step={0.01} value={draft.grade_avg ?? ""} onChange={(e) => set("grade_avg", e.target.value)} />
          </Field>
        </div>
        <p className="hint mt-2 text-[12px]">{t("applicant.gradesOnSite")}</p>
      </Block>

      {status && (
        <p aria-live="polite" className={`px-1 text-center text-[13px] font-semibold ${status === "applicant.saved" ? "text-open" : "text-tg-destructive"}`}>
          {status === "applicant.saved" && <IconCheck className="mr-1 inline size-4" />}
          {t(status)}
        </p>
      )}

      <Block n="03" title={t("applicant.tests")} hint={t("applicant.testsHint")}>
        <List empty={!data.tests.length}>
          {data.tests.map((x) => (
            <Row key={x.id} onDelete={() => void remove("deleteTest", x.id)}>
              <p className="font-bold">
                {x.test === "other" ? x.test_name : t(`testKind.${x.test}`)} · <span className="tabular-nums">{x.score}</span>
                {x.valid_until && x.valid_until < data.today && <span className="ml-2 rounded-full bg-tg-destructive/15 px-2 py-0.5 text-[11px] font-bold text-tg-destructive">{t("applicant.expired")}</span>}
              </p>
              <p className="hint text-[12px]">
                {[x.sub_scores, x.taken_on && data.dates[x.taken_on], x.valid_until && `${t("applicant.validUntil")}: ${data.dates[x.valid_until]}`].filter(Boolean).join(" · ")}
              </p>
            </Row>
          ))}
        </List>
        {add(t("applicant.addTest"), { kind: "test" })}
      </Block>

      <Block n="04" title={t("applicant.essays")} hint={t("applicant.essaysHint")}>
        <List empty={!data.essays.length}>
          {data.essays.map((x) => (
            <Row key={x.id} onDelete={() => void remove("deleteEssay", x.id)}>
              <button className="block w-full text-left" onClick={() => { haptic.select(); setForm({ kind: "essay", item: x }); }}>
                <p className="font-bold text-tg-link">{x.title}</p>
                <p className="hint text-[12px]">
                  {[t("applicant.words", { n: x.words }), t("applicant.versions", { n: x.versionCount }), ...x.tags.map((g) => t(`essayTag.${g}`))].join(" · ")}
                </p>
              </button>
            </Row>
          ))}
        </List>
        {add(t("applicant.newEssay"), { kind: "essay" })}
      </Block>

      <Block n="05" title={t("applicant.recommenders")} hint={t("applicant.recommendersHint")}>
        <List empty={!data.recommenders.length}>
          {data.recommenders.map((x) => (
            <Row key={x.id} onDelete={() => void remove("deleteRecommender", x.id)}>
              <button className="block w-full text-left" onClick={() => { haptic.select(); setForm({ kind: "recommender", item: x }); }}>
                <p className="font-bold text-tg-link">{x.name}</p>
                {(x.position || x.contact) && <p className="hint text-[12px]">{[x.position, x.contact].filter(Boolean).join(" · ")}</p>}
              </button>
              <select className="field mt-2 py-1.5 text-[13px] font-semibold" value={x.status} onChange={(e) => void setRecStatus(x, e.target.value)} aria-label={t("applicant.status")}>
                {RECOMMENDER_STATUSES.map((s) => <option key={s} value={s}>{t(`recommenderStatus.${s}`)}</option>)}
              </select>
            </Row>
          ))}
        </List>
        {add(t("applicant.addRecommender"), { kind: "recommender" })}
      </Block>

      <Block n="06" title={t("applicant.documents")} hint={t("applicant.documentsHint")}>
        <p className="text-[12px] font-semibold text-tg-hint">{t("applicant.used", { used: mb(data.usedBytes), total: mb(data.quotaBytes ?? DOC_QUOTA_BYTES) })}</p>
        <div className="mt-1.5 mb-3 h-1.5 overflow-hidden rounded-full bg-tg-secondary">
          <div className="h-full rounded-full bg-accent" style={{ width: `${Math.min(100, (data.usedBytes / (data.quotaBytes ?? DOC_QUOTA_BYTES)) * 100)}%` }} />
        </div>
        <List empty={!data.documents.length}>
          {data.documents.map((x) => (
            <Row key={x.id} onDelete={() => void remove("deleteDocument", x.id)}>
              <button className="flex w-full items-start gap-2 text-left" onClick={() => void openDoc(x.id)}>
                <IconFile className="mt-0.5 size-4 shrink-0 text-accent" />
                <span className="min-w-0">
                  <span className="block font-bold text-tg-link">{x.title}</span>
                  <span className="hint block text-[12px]">{t(`documentKind.${x.kind}`)} · {size(x.size_bytes)}</span>
                </span>
              </button>
            </Row>
          ))}
        </List>
        {add(t("applicant.upload"), { kind: "document" })}
        {data.documents.length > 0 && (
          <button className="mt-3 block text-[13px] font-semibold text-tg-destructive" onClick={() => void removeAllDocs()}>
            {t("applicant.deleteAll")}
          </button>
        )}
      </Block>

      <Block n="07" title={t("applicant.achievements")}>
        <p className="text-[14px]">{t("applicant.achievementsText", { n: data.achievements })}</p>
        <Link href="/tma/portfolio" className="mt-2 inline-flex items-center gap-1 text-[14px] font-bold text-tg-link" onClick={() => haptic.select()}>
          {t("applicant.toPortfolio")} <IconArrowRight className="size-4" />
        </Link>
      </Block>

      {dirty && <button className="sr-only" onClick={() => void saveProfile()}>{t("applicant.save")}</button>}
    </div>
  );
}

function Block({ n, title, hint, children }: { n: string; title: string; hint?: string; children: ReactNode }) {
  return (
    <section className="section p-4">
      <div className="flex items-baseline gap-2.5">
        <span className="text-[12px] font-extrabold text-accent tabular-nums">{n}</span>
        <div>
          <h2 className="text-[18px] font-extrabold tracking-[-0.02em]">{title}</h2>
          {hint && <p className="hint text-[12px]">{hint}</p>}
        </div>
      </div>
      <div className="mt-3">{children}</div>
    </section>
  );
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block min-w-0">
      <span className="mb-1 block text-[12px] font-bold tracking-[0.04em] text-tg-hint uppercase">{label}</span>
      {children}
    </label>
  );
}

function List({ empty, children }: { empty: boolean; children: ReactNode }) {
  const t = useTranslations("applicant");
  return empty ? <p className="hint text-[13px]">{t("empty")}</p> : <ul className="divide-y divide-tg-separator/60">{children}</ul>;
}

function Row({ onDelete, children }: { onDelete: () => void; children: ReactNode }) {
  const t = useTranslations("applicant");
  return (
    <li className="flex items-start gap-2 py-2.5 first:pt-0">
      <div className="min-w-0 flex-1 text-[15px]">{children}</div>
      <button className="grid size-8 shrink-0 place-items-center rounded-full text-tg-hint active:text-tg-destructive" aria-label={t("delete")} onClick={onDelete}>
        <IconTrash className="size-[17px]" />
      </button>
    </li>
  );
}

type Call = (action: string, body?: { id?: string; data?: unknown }) => Promise<{ path?: string; token?: string }>;

/** Add / edit one item. The Telegram MainButton submits it (bound through `bind`). */
function ItemForm({ form, data, bind, call, onBusy, onDone }: { form: Form; data: Data; bind: React.RefObject<{ submit: () => void } | null>; call: Call; onBusy: (b: boolean) => void; onDone: () => void }) {
  const t = useTranslations();
  const ref = useRef<HTMLFormElement>(null);
  const busy = useRef(false);
  const [error, setError] = useState<string | null>(null);
  const [test, setTest] = useState("ielts");
  const [docKind, setDocKind] = useState("transcript");
  const essay = form.kind === "essay" ? form.item : undefined;
  const rec = form.kind === "recommender" ? form.item : undefined;
  const [body, setBody] = useState(essay?.body ?? "");

  async function submit() {
    const f = ref.current;
    if (!f || busy.current || !f.reportValidity()) return;
    const fd = new FormData(f);
    const s = (k: string) => String(fd.get(k) ?? "").trim() || null;
    const n = (k: string) => (s(k) ? Number(s(k)!.replace(",", ".")) : null);
    busy.current = true;
    onBusy(true);
    setError(null);
    try {
      if (form.kind === "test") {
        await call("test", { data: { test: s("test"), test_name: s("test_name"), score: n("score"), sub_scores: s("sub_scores"), taken_on: s("taken_on"), valid_until: s("valid_until") } });
      } else if (form.kind === "essay") {
        await call("essay", { id: essay?.id, data: { title: s("title") ?? "", tags: fd.getAll("tags").map(String), body } });
      } else if (form.kind === "recommender") {
        await call("recommender", { id: rec?.id, data: { name: s("name") ?? "", position: s("position"), contact: s("contact"), status: s("status"), note: s("note") } });
      } else {
        const file = fd.get("file");
        if (!(file instanceof File) || !file.size) throw new Error("errors.invalid");
        if (file.size > DOC_MAX_BYTES) throw new Error("applicant.fileTooBig");
        if (!(PROOF_MIME_TYPES as readonly string[]).includes(file.type)) throw new Error("applicant.fileType");
        if (data.usedBytes + file.size > (data.quotaBytes ?? DOC_QUOTA_BYTES)) throw new Error("applicant.quota");
        if (docKind === "passport" && !(await confirmDialog(t("applicant.passportWarn")))) return;
        const prep = await call("upload", { data: { file_name: file.name.slice(0, 200) || "file", mime_type: file.type, size: file.size } });
        const sb = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, { auth: { persistSession: false } });
        const { error: upErr } = await sb.storage.from(DOCS_BUCKET).uploadToSignedUrl(prep.path!, prep.token!, file, { contentType: file.type });
        if (upErr) throw new Error("tma.error");
        await call("document", { data: { kind: docKind, title: s("title") ?? file.name, path: prep.path, file_name: file.name } });
      }
      haptic.success();
      onDone();
    } catch (e) {
      haptic.error();
      setError(errorKey(e));
    } finally {
      busy.current = false;
      onBusy(false);
    }
  }

  useEffect(() => {
    bind.current = { submit: () => void submit() };
    return () => {
      bind.current = null;
    };
  });

  const title = {
    test: t("applicant.addTest"),
    essay: essay ? essay.title : t("applicant.newEssay"),
    recommender: rec ? rec.name : t("applicant.addRecommender"),
    document: t("applicant.upload"),
  }[form.kind];

  return (
    <form
      ref={ref}
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        void submit();
      }}
    >
      <ScreenTitle eyebrow={t("applicant.title")}>{title}</ScreenTitle>
      <div className="section grid gap-3 p-4">
        {form.kind === "test" && (
          <>
            <div className="grid grid-cols-[minmax(0,1fr)_96px] gap-2">
              <Field label={t("applicant.test")}>
                <select name="test" className="field" value={test} onChange={(e) => setTest(e.target.value)}>
                  {TEST_KINDS.map((k) => <option key={k} value={k}>{t(`testKind.${k}`)}</option>)}
                </select>
              </Field>
              <Field label={t("applicant.score")}>
                <input name="score" required type="number" inputMode="decimal" min={0} max={1600} step="any" className="field" />
              </Field>
            </div>
            {test === "other" && (
              <Field label={t("applicant.testName")}>
                <input name="test_name" required maxLength={100} className="field" />
              </Field>
            )}
            <Field label={t("applicant.subScores")}>
              <input name="sub_scores" maxLength={200} placeholder={t("applicant.subScoresPh")} className="field" />
            </Field>
            <div className="grid grid-cols-2 gap-2">
              <Field label={t("applicant.takenOn")}>
                <input name="taken_on" type="date" max={data.today} className="field" />
              </Field>
              <Field label={t("applicant.validUntil")}>
                <input name="valid_until" type="date" className="field" />
              </Field>
            </div>
          </>
        )}

        {form.kind === "essay" && (
          <>
            <Field label={t("applicant.essayTitle")}>
              <input name="title" required maxLength={200} defaultValue={essay?.title} className="field" />
            </Field>
            <div className="flex flex-wrap gap-1.5">
              {ESSAY_TAGS.map((g) => (
                <label key={g} className="pill cursor-pointer bg-tg-secondary font-semibold has-[:checked]:bg-tg-button has-[:checked]:text-tg-button-text">
                  <input type="checkbox" name="tags" value={g} defaultChecked={essay?.tags.includes(g)} className="sr-only" />
                  {t(`essayTag.${g}`)}
                </label>
              ))}
            </div>
            <Field label={t("applicant.essayBody")}>
              <textarea maxLength={20000} value={body} onChange={(e) => setBody(e.target.value)} className="field min-h-64 leading-relaxed" />
            </Field>
            <p className="hint text-[12px]">{t("applicant.words", { n: countWords(body) })}</p>
          </>
        )}

        {form.kind === "recommender" && (
          <>
            <Field label={t("applicant.name")}>
              <input name="name" required maxLength={200} defaultValue={rec?.name} className="field" />
            </Field>
            <Field label={t("applicant.position")}>
              <input name="position" maxLength={200} defaultValue={rec?.position ?? ""} placeholder={t("applicant.positionPh")} className="field" />
            </Field>
            <Field label={t("applicant.contact")}>
              <input name="contact" maxLength={200} defaultValue={rec?.contact ?? ""} className="field" />
            </Field>
            <Field label={t("applicant.status")}>
              <select name="status" defaultValue={rec?.status ?? "planned"} className="field">
                {RECOMMENDER_STATUSES.map((s) => <option key={s} value={s}>{t(`recommenderStatus.${s}`)}</option>)}
              </select>
            </Field>
            <Field label={t("applicant.note")}>
              <textarea name="note" maxLength={1000} defaultValue={rec?.note ?? ""} className="field min-h-20" />
            </Field>
          </>
        )}

        {form.kind === "document" && (
          <>
            <Field label={t("applicant.kind")}>
              <select className="field" value={docKind} onChange={(e) => setDocKind(e.target.value)}>
                {DOCUMENT_KINDS.map((k) => <option key={k} value={k}>{t(`documentKind.${k}`)}</option>)}
              </select>
            </Field>
            {docKind === "passport" && <p className="hint text-[12px]">{t("applicant.passportNote")}</p>}
            <Field label={t("applicant.docTitle")}>
              <input name="title" maxLength={200} placeholder={t("applicant.docTitlePh")} className="field" />
            </Field>
            <Field label={t("applicant.file")}>
              <input name="file" type="file" required accept={PROOF_MIME_TYPES.join(",")} className="mt-1 block w-full text-sm text-tg-hint file:mr-3 file:rounded-[10px] file:border-0 file:bg-tg-button file:px-3 file:py-1.5 file:text-sm file:font-semibold file:text-tg-button-text" />
            </Field>
            <p className="hint text-[12px]">{t("applicant.documentsHint")}</p>
          </>
        )}
      </div>
      {error && <p className="px-1 text-sm text-tg-destructive" role="alert">{t(error)}</p>}
      {/* Fallback for clients without the MainButton (and for keyboard users). */}
      <button type="submit" className="sr-only">{t("applicant.save")}</button>
    </form>
  );
}
