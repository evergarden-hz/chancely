"use client";

import Link from "next/link";
import { useState } from "react";
import { useTranslations } from "use-intl";
import { APPLICATION_STATUSES } from "@/lib/constants";
import type { TmaCard, TmaSaved } from "@/lib/tma/present";
import { confirmDialog, haptic } from "../telegram";
import { useMainButton, useTma } from "../TmaRoot";
import { IconBell, IconBellOff, IconCheck, IconChevronDown, IconStar, IconTrash } from "@/components/icons";
import { Empty, ErrorBox, OpportunityCard, ScreenTitle, Spinner, useApiData } from "../ui";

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
  const [filter, setFilter] = useState<(typeof APPLICATION_STATUSES)[number] | null>(null);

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

  const items = data?.items ?? [];
  const shown = filter ? items.filter((i) => i.saved.status === filter) : items;

  return (
    <div className="space-y-3">
      <ScreenTitle eyebrow={t("tracker.title")}>{t.rich("tracker.titleRich", { em: (c) => <em>{c}</em> })}</ScreenTitle>
      {items.length > 0 && (
        <div className="-mx-4 flex gap-1.5 overflow-x-auto px-4 pb-1 [scrollbar-width:none]">
          {([null, ...APPLICATION_STATUSES] as const).map((st) => {
            const n = st ? items.filter((i) => i.saved.status === st).length : items.length;
            const on = filter === st;
            return (
              <button
                key={st ?? "all"}
                onClick={() => { haptic.select(); setFilter(st); }}
                aria-pressed={on}
                className={`pill gap-1.5 font-bold ${on ? "bg-tg-text text-tg-bg" : "bg-tg-section text-tg-text"}`}
              >
                {st ? t(`status.${st}`) : t("tma.all")}
                <span className={`tabular-nums ${on ? "opacity-70" : "text-tg-hint"}`}>{n}</span>
              </button>
            );
          })}
        </div>
      )}
      {error ? (
        <ErrorBox onRetry={() => void reload()} />
      ) : loading && !data ? (
        <Spinner />
      ) : !data?.items.length ? (
        <Empty icon={<IconStar />} text={t("tma.savedEmpty")} action={<Link href="/tma" className="tg-btn bg-tg-button text-tg-button-text">{t("tma.toCatalog")}</Link>} />
      ) : shown.length === 0 ? (
        <p className="rounded-[20px] border-2 border-dashed border-tg-hint/25 px-4 py-8 text-center text-[14px] text-tg-hint">{t("tracker.columnEmpty")}</p>
      ) : (
        <div className="space-y-2.5">
          {shown.map((i) => (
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
          className="h-10 min-w-0 flex-1 rounded-[12px] bg-tg-secondary px-3 text-sm font-bold text-tg-text"
        >
          {APPLICATION_STATUSES.map((s) => (
            <option key={s} value={s}>{t(`status.${s}`)}</option>
          ))}
        </select>
        {item.card && (
          <button
            className={`grid size-10 shrink-0 place-items-center rounded-[12px] ${item.saved.remind ? "bg-accent/15 text-accent" : "bg-tg-secondary text-tg-hint"}`}
            aria-pressed={item.saved.remind}
            aria-label={item.saved.remind ? t("opp.reminding") : t("opp.remind")}
            onClick={() => void run({ action: "remind" })}
          >
            {item.saved.remind ? <IconBell className="size-[18px]" /> : <IconBellOff className="size-[18px]" />}
          </button>
        )}
        <button className="grid size-10 shrink-0 place-items-center rounded-[12px] bg-tg-secondary text-tg-destructive" onClick={onRemove} aria-label={t("tracker.remove")}>
          <IconTrash className="size-[18px]" />
        </button>
      </div>
      <button className="inline-flex items-center gap-1 text-[13px] font-bold text-tg-link" onClick={() => setOpen(!open)} aria-expanded={open}>
        {t("tma.details")}
        {!open && (item.saved.result || item.saved.notes) ? <span className="size-1.5 rounded-full bg-accent" /> : null}
        <IconChevronDown className={`size-4 transition-transform ${open ? "rotate-180" : ""}`} />
      </button>
      {open && (
        <div className="space-y-2">
          <input className="field" value={result} maxLength={500} placeholder={t("tracker.resultPh")} aria-label={t("tracker.result")} onChange={(e) => { setResult(e.target.value); setState("idle"); }} />
          <textarea className="field min-h-20" value={notes} maxLength={5000} placeholder={t("tracker.notes")} aria-label={t("tracker.notes")} onChange={(e) => { setNotes(e.target.value); setState("idle"); }} />
          <div className="flex items-center gap-3">
            <button className="tg-btn bg-tg-button py-2 text-sm text-tg-button-text" disabled={state === "saving"} onClick={() => void saveText()}>
              {t("tma.saveChanges")}
            </button>
            {state === "saved" && <span className="inline-flex items-center gap-1 text-sm font-semibold text-open"><IconCheck className="size-4" /> {t("tma.changesSaved")}</span>}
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
