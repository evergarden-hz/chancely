"use client";

import Link from "next/link";
import { useState } from "react";
import { useTranslations } from "use-intl";
import { APPLICATION_STATUSES } from "@/lib/constants";
import type { TmaCard, TmaSaved } from "@/lib/tma/present";
import { confirmDialog, haptic } from "../telegram";
import { useMainButton, useTma } from "../TmaRoot";
import { Empty, ErrorBox, OpportunityCard, Spinner, useApiData } from "../ui";

interface Item {
  opportunityId: string;
  saved: TmaSaved;
  card: TmaCard | null;
  title: string | null;
}

export default function SavedScreen() {
  const t = useTranslations();
  const { api } = useTma();
  const { data, setData, error, loading, reload } = useApiData<{ items: Item[] }>("/api/tma/saved");
  useMainButton(null);

  async function post(id: string, body: Record<string, unknown>): Promise<TmaSaved | null> {
    const res = await api<{ saved: TmaSaved | null }>("/api/tma/saved", { method: "POST", body: { ...body, opportunity_id: id } });
    setData((d) =>
      d && {
        items: res.saved
          ? d.items.map((i) => (i.opportunityId === id ? { ...i, saved: res.saved!, card: i.card && { ...i.card, saved: res.saved } } : i))
          : d.items.filter((i) => i.opportunityId !== id),
      },
    );
    return res.saved;
  }

  async function remove(id: string) {
    if (!(await confirmDialog(t("tma.removeConfirm")))) return;
    await post(id, { action: "remove" });
    haptic.success();
  }

  return (
    <div className="space-y-3">
      <header className="px-1">
        <h1 className="text-[22px] font-bold">{t("tracker.title")}</h1>
        <p className="hint">{t("tracker.lead")}</p>
      </header>
      {error ? (
        <ErrorBox onRetry={() => void reload()} />
      ) : loading && !data ? (
        <Spinner />
      ) : !data?.items.length ? (
        <Empty icon="⭐" text={t("tma.savedEmpty")} action={<Link href="/tma" className="tg-btn bg-tg-button text-tg-button-text">{t("tma.toCatalog")}</Link>} />
      ) : (
        <div className="space-y-2.5">
          {data.items.map((i) => (
            <TrackerItem key={i.opportunityId} item={i} onPost={(body) => post(i.opportunityId, body)} onRemove={() => void remove(i.opportunityId)} />
          ))}
        </div>
      )}
    </div>
  );
}

function TrackerItem({ item, onPost, onRemove }: { item: Item; onPost: (b: Record<string, unknown>) => Promise<TmaSaved | null>; onRemove: () => void }) {
  const t = useTranslations();
  const [open, setOpen] = useState(false);
  const [result, setResult] = useState(item.saved.result ?? "");
  const [notes, setNotes] = useState(item.saved.notes ?? "");
  const [state, setState] = useState<"idle" | "saving" | "saved" | "error">("idle");

  async function run(body: Record<string, unknown>) {
    try {
      await onPost(body);
      haptic.success();
      return true;
    } catch {
      haptic.error();
      return false;
    }
  }

  async function saveText() {
    setState("saving");
    setState((await run({ action: "update", result, notes })) ? "saved" : "error");
  }

  const controls = (
    <div className="mt-3 space-y-2 border-t border-tg-separator pt-3">
      <div className="flex items-center gap-2">
        <label className="sr-only" htmlFor={`st-${item.opportunityId}`}>{t("tma.status")}</label>
        <select
          id={`st-${item.opportunityId}`}
          value={item.saved.status}
          onChange={(e) => void run({ action: "update", status: e.target.value })}
          className="min-w-0 flex-1 rounded-xl bg-tg-secondary px-3 py-2 text-sm font-medium text-tg-text"
        >
          {APPLICATION_STATUSES.map((s) => (
            <option key={s} value={s}>{t(`status.${s}`)}</option>
          ))}
        </select>
        {item.card && (
          <button
            className="shrink-0 rounded-xl bg-tg-secondary px-3 py-2 text-sm"
            aria-pressed={item.saved.remind}
            aria-label={item.saved.remind ? t("tma.remindOn") : t("tma.remindOff")}
            onClick={() => void run({ action: "remind" })}
          >
            {item.saved.remind ? "🔔" : "🔕"}
          </button>
        )}
        <button className="shrink-0 rounded-xl bg-tg-secondary px-3 py-2 text-sm text-tg-destructive" onClick={onRemove} aria-label={t("tracker.remove")}>
          ✕
        </button>
      </div>
      <button className="text-sm text-tg-link" onClick={() => setOpen(!open)} aria-expanded={open}>
        {open ? "▾" : "▸"} {t("tma.details")}
        {!open && (item.saved.result || item.saved.notes) ? " •" : ""}
      </button>
      {open && (
        <div className="space-y-2">
          <input className="field" value={result} maxLength={500} placeholder={t("tracker.resultPh")} aria-label={t("tracker.result")} onChange={(e) => { setResult(e.target.value); setState("idle"); }} />
          <textarea className="field min-h-20" value={notes} maxLength={5000} placeholder={t("tracker.notes")} aria-label={t("tracker.notes")} onChange={(e) => { setNotes(e.target.value); setState("idle"); }} />
          <div className="flex items-center gap-3">
            <button className="tg-btn bg-tg-button py-2 text-sm text-tg-button-text" disabled={state === "saving"} onClick={() => void saveText()}>
              {t("tma.saveChanges")}
            </button>
            {state === "saved" && <span className="text-sm text-emerald-600 dark:text-emerald-400">✓ {t("tma.changesSaved")}</span>}
            {state === "error" && <span className="text-sm text-tg-destructive">{t("tma.error")}</span>}
          </div>
        </div>
      )}
    </div>
  );

  if (!item.card) {
    return (
      <article className="section p-3.5">
        <h3 className="font-semibold">{item.title}</h3>
        <p className="hint mt-1">{t("tma.archived")}</p>
        {controls}
      </article>
    );
  }
  return <OpportunityCard card={item.card}>{controls}</OpportunityCard>;
}
