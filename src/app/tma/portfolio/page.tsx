"use client";

import { createClient } from "@supabase/supabase-js";
import { useEffect, useRef, useState } from "react";
import { useTranslations } from "use-intl";
import { ACHIEVEMENT_TYPES, OPPORTUNITY_LEVELS, PROOF_BUCKET, PROOF_MAX_BYTES, PROOF_MIME_TYPES } from "@/lib/constants";
import { alertDialog, confirmDialog, haptic } from "../telegram";
import { ApiError, useMainButton, useTma } from "../TmaRoot";
import { IconFile, IconMedal, IconPlus, IconStar, IconTrash } from "@/components/icons";
import { Empty, ErrorBox, ScreenTitle, Spinner, useApiData } from "../ui";

interface Achievement {
  id: string;
  title: string;
  meta: string;
  result: string | null;
  description: string | null;
  hasProof: boolean;
}

export default function PortfolioScreen() {
  const t = useTranslations();
  const { api, setBackHandler } = useTma();
  const { data, error, loading, reload } = useApiData<{ items: Achievement[] }>("/api/tma/portfolio");
  const [adding, setAdding] = useState(false);
  const [sending, setSending] = useState(false);
  const form = useRef<{ submit: () => void; busy: boolean } | null>(null);
  const [formBusy, setFormBusy] = useState(false);

  useEffect(() => {
    setBackHandler(adding ? () => setAdding(false) : null);
    return () => setBackHandler(null);
  }, [adding, setBackHandler]);

  async function sendPdf() {
    setSending(true);
    try {
      await api("/api/tma/portfolio/pdf", { method: "POST" });
      haptic.success();
      alertDialog(t("tma.pdfSent"));
    } catch (e) {
      haptic.error();
      alertDialog(e instanceof ApiError && e.status === 429 ? t("errors.rate") : t("tma.pdfFailed"));
    } finally {
      setSending(false);
    }
  }

  useMainButton(
    adding
      ? { text: t("portfolio.save"), onClick: () => form.current?.submit(), progress: formBusy }
      : data?.items.length
        ? { text: t("tma.sendPdf"), onClick: () => void sendPdf(), progress: sending }
        : null,
  );

  async function remove(id: string) {
    if (!(await confirmDialog(t("tma.deleteConfirm")))) return;
    try {
      await api(`/api/tma/portfolio?id=${id}`, { method: "DELETE" });
      haptic.success();
      void reload();
    } catch {
      haptic.error();
    }
  }

  if (adding) {
    return (
      <AchievementForm
        bind={form}
        onBusy={setFormBusy}
        onDone={() => {
          setAdding(false);
          void reload();
        }}
      />
    );
  }

  return (
    <div className="space-y-3">
      <ScreenTitle eyebrow={t("portfolio.title")}>{t.rich("portfolio.titleRich", { em: (c) => <em>{c}</em> })}</ScreenTitle>
      <p className="hint px-1">{t("portfolio.lead")}</p>
      <button className="tg-btn w-full justify-start bg-tg-section text-tg-link" onClick={() => { haptic.select(); setAdding(true); }}>
        <span className="grid size-8 place-items-center rounded-full bg-tg-button text-tg-button-text"><IconPlus className="size-4" /></span>
        {t("portfolio.add")}
      </button>
      {error ? (
        <ErrorBox onRetry={() => void reload()} />
      ) : loading && !data ? (
        <Spinner />
      ) : !data?.items.length ? (
        <Empty icon={<IconStar />} text={t("portfolio.empty")} />
      ) : (
        <ul className="space-y-2.5">
          {data.items.map((a) => (
            <li key={a.id} className="section p-4">
              <div className="flex items-start gap-3">
                <span className="grid size-11 shrink-0 place-items-center rounded-[14px] bg-accent/15 text-accent"><IconMedal className="size-[22px]" /></span>
                <div className="min-w-0 flex-1">
                  <h3 className="text-[16px] leading-snug font-extrabold tracking-[-0.02em]">{a.title}</h3>
                  <p className="hint mt-0.5 text-[13px]">{a.meta}</p>
                  {a.result && <span className="mt-2 inline-block rounded-full bg-accent/15 px-2.5 py-1 text-[12px] font-bold text-accent">{a.result}</span>}
                  {a.description && <p className="mt-2 text-sm whitespace-pre-line text-tg-subtitle">{a.description}</p>}
                  {a.hasProof && (
                    <p className="hint mt-2 inline-flex items-center gap-1 text-[12px] font-semibold"><IconFile className="size-3.5" /> {t("tma.proofAttached")}</p>
                  )}
                </div>
                <button className="grid size-9 shrink-0 place-items-center rounded-full text-tg-hint active:text-tg-destructive" aria-label={t("portfolio.delete")} onClick={() => void remove(a.id)}>
                  <IconTrash className="size-[18px]" />
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function today(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Tashkent" }).format(new Date());
}

function AchievementForm({ bind, onBusy, onDone }: { bind: React.RefObject<{ submit: () => void; busy: boolean } | null>; onBusy: (b: boolean) => void; onDone: () => void }) {
  const t = useTranslations();
  const { api } = useTma();
  const ref = useRef<HTMLFormElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const busy = useRef(false);

  async function submit() {
    const f = ref.current;
    if (!f || busy.current) return;
    if (!f.reportValidity()) return;
    const fd = new FormData(f);
    const file = fd.get("proof");
    setError(null);
    busy.current = true;
    onBusy(true);
    try {
      let proof: { proof_path: string; proof_name: string } | null = null;
      if (file instanceof File && file.size > 0) {
        if (file.size > PROOF_MAX_BYTES) throw new Error(t("portfolio.fileTooBig"));
        if (!(PROOF_MIME_TYPES as readonly string[]).includes(file.type)) throw new Error(t("portfolio.fileType"));
        setStatus(t("tma.uploading"));
        const prep = await api<{ path: string; token: string }>("/api/tma/portfolio/upload", {
          method: "POST",
          body: { file_name: file.name.slice(0, 200) || "file", mime_type: file.type, size: file.size },
        });
        const sb = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, { auth: { persistSession: false } });
        const { error: upErr } = await sb.storage.from(PROOF_BUCKET).uploadToSignedUrl(prep.path, prep.token, file, { contentType: file.type });
        if (upErr) throw new Error(t("tma.error"));
        proof = { proof_path: prep.path, proof_name: file.name };
      }
      await api("/api/tma/portfolio", {
        method: "POST",
        body: {
          title: fd.get("title"),
          type: fd.get("type"),
          level: fd.get("level") || null,
          date: fd.get("date") || null,
          result: fd.get("result") || null,
          description: fd.get("description") || null,
          ...proof,
        },
      });
      haptic.success();
      onDone();
    } catch (e) {
      haptic.error();
      setError(
        e instanceof ApiError
          ? e.code === "fileTooBig" || e.code === "fileType"
            ? t(`portfolio.${e.code}`)
            : t(`errors.${["invalid", "rate"].includes(e.code) ? e.code : "generic"}`)
          : e instanceof Error ? e.message : t("tma.error"),
      );
    } finally {
      setStatus(null);
      busy.current = false;
      onBusy(false);
    }
  }

  useEffect(() => {
    bind.current = { submit: () => void submit(), busy: false };
    return () => {
      bind.current = null;
    };
  });

  return (
    <form
      ref={ref}
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        void submit();
      }}
    >
      <ScreenTitle eyebrow={t("portfolio.title")}>{t("portfolio.add")}</ScreenTitle>
      <div className="section space-y-3 p-4">
        <label className="block">
          <span className="hint">{t("portfolio.titleField")} *</span>
          <input name="title" required maxLength={200} className="field mt-1" />
        </label>
        <div className="grid grid-cols-2 gap-2">
          <label className="block">
            <span className="hint">{t("portfolio.type")}</span>
            <select name="type" className="field mt-1" defaultValue="olympiad">
              {ACHIEVEMENT_TYPES.map((x) => <option key={x} value={x}>{t(`achievementType.${x}`)}</option>)}
            </select>
          </label>
          <label className="block">
            <span className="hint">{t("portfolio.level")}</span>
            <select name="level" className="field mt-1" defaultValue="">
              <option value="">—</option>
              {OPPORTUNITY_LEVELS.map((x) => <option key={x} value={x}>{t(`level.${x}`)}</option>)}
            </select>
          </label>
        </div>
        <label className="block">
          <span className="hint">{t("portfolio.date")}</span>
          <input name="date" type="date" max={today()} className="field mt-1" />
        </label>
        <label className="block">
          <span className="hint">{t("portfolio.result")}</span>
          <input name="result" maxLength={200} className="field mt-1" />
        </label>
        <label className="block">
          <span className="hint">{t("portfolio.description")}</span>
          <textarea name="description" maxLength={2000} className="field mt-1 min-h-24" />
        </label>
        <label className="block">
          <span className="hint">{t("portfolio.proof")}</span>
          <input name="proof" type="file" accept={PROOF_MIME_TYPES.join(",")} className="mt-1 block w-full text-sm text-tg-hint file:mr-3 file:rounded-[10px] file:border-0 file:bg-tg-button file:px-3 file:py-1.5 file:text-sm file:font-semibold file:text-tg-button-text" />
        </label>
      </div>
      {status && <p className="hint px-1">{status}</p>}
      {error && <p className="px-1 text-sm text-tg-destructive" role="alert">{error}</p>}
      {/* Fallback for clients without the MainButton (and for keyboard users). */}
      <button type="submit" className="sr-only">{t("portfolio.save")}</button>
    </form>
  );
}
