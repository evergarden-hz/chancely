"use client";

import Link from "next/link";
import { useState } from "react";
import { useTranslations } from "use-intl";
import { IconCalendar, IconCheck, IconPlus, IconTrash } from "@/components/icons";
import type { PlanView } from "@/lib/plan-view";
import { confirmDialog, haptic, openTelegramLink } from "../telegram";
import { FREE_PLAN_LIMIT } from "@/lib/pro";
import { useMainButton, useTma } from "../TmaRoot";
import { Empty, ErrorBox, ScreenTitle, Spinner, useApiData } from "../ui";

type Data = PlanView & { today: string };
const BUCKETS = ["overdue", "thisWeek", "nextWeek", "later"] as const;

/** "My plan" in the Mini App: same rows as the site; tick, move a date, add or delete own steps. */
export default function PlanScreen() {
  const t = useTranslations();
  const { api } = useTma();
  const { data, setData, error, loading, reload } = useApiData<Data>("/api/tma/plan");
  const [moving, setMoving] = useState<string | null>(null);
  const [draft, setDraft] = useState({ title: "", saved_id: "", due_on: "" });
  useMainButton(null);

  async function post(body: Record<string, unknown>) {
    try {
      setData(await api<Data>("/api/tma/plan", { method: "POST", body }));
      haptic.success();
      return true;
    } catch {
      haptic.error();
      return false;
    }
  }

  if (error) return <ErrorBox onRetry={() => void reload()} />;
  if (loading && !data) return <Spinner />;
  if (!data?.rows.length)
    return (
      <div className="space-y-3">
        <ScreenTitle eyebrow={t("plan.eyebrow")}>{t("plan.title")}</ScreenTitle>
        <Empty icon={<IconCalendar />} text={t("plan.empty")} action={<Link href="/tma" className="tg-btn bg-tg-button text-tg-button-text">{t("tma.toCatalog")}</Link>} />
      </div>
    );

  const add = async () => {
    const saved_id = draft.saved_id || data.applications[0]!.id;
    if (await post({ action: "add", title: draft.title.trim(), saved_id, due_on: draft.due_on || data.today })) setDraft({ title: "", saved_id, due_on: "" });
  };

  return (
    <div className="space-y-4">
      <ScreenTitle eyebrow={t("plan.eyebrow")}>{t.rich("plan.titleRich", { em: (c) => <em>{c}</em> })}</ScreenTitle>
      <p className="hint px-1 text-[13px]">{t("plan.remindHint")}</p>
      {data.hidden > 0 && (
        <button type="button" className="w-full rounded-[14px] bg-tg-section px-3 py-2 text-left text-[13px] font-semibold" onClick={() => data.proUrl && openTelegramLink(data.proUrl)}>
          ⭐ {t("pro.planLimit", { n: FREE_PLAN_LIMIT, hidden: data.hidden })} <span className="text-tg-link">{t("pro.cta")}</span>
        </button>
      )}

      {BUCKETS.map((b) => {
        const rows = data.rows.filter((r) => r.bucket === b && (!r.done || b !== "overdue"));
        if (!rows.length) return null;
        return (
          <section key={b}>
            <h2 className={`mb-1.5 px-1 text-[13px] font-extrabold tracking-[0.04em] uppercase ${b === "overdue" ? "text-urgent" : "text-tg-hint"}`}>{t(`plan.${b}`)}</h2>
            <ul className="section divide-y divide-tg-separator/60">
              {rows.map((r) => (
                <li key={r.id} className={`flex gap-3 p-3.5 ${r.done ? "opacity-60" : ""}`}>
                  <button
                    onClick={() => void post({ action: "done", id: r.id, done: !r.done })}
                    className={`mt-0.5 grid size-7 shrink-0 place-items-center rounded-full border-2 ${r.done ? "border-open bg-open text-white" : "border-tg-hint/40 text-transparent"}`}
                    aria-label={r.done ? t("plan.undo") : t("plan.markDone")}
                  >
                    <IconCheck className="size-4" />
                  </button>
                  <div className="min-w-0 flex-1">
                    <p className={`text-[15px] leading-snug font-semibold ${r.done ? "line-through" : ""}`}>{r.title}</p>
                    <p className="hint mt-0.5 text-[12px]">
                      <span className={b === "overdue" ? "font-bold text-urgent" : "font-bold"}>{t("plan.due", { date: r.dueText })}</span> · {r.opportunity.title}
                    </p>
                    {!r.done && (
                      moving === r.id ? (
                        <div className="mt-2 flex items-center gap-2">
                          <input
                            type="date"
                            className="field h-10 flex-1"
                            defaultValue={r.due}
                            aria-label={t("plan.changeDate")}
                            onChange={(e) => e.target.value && void post({ action: "move", id: r.id, due_on: e.target.value }).then(() => setMoving(null))}
                          />
                          {r.custom && (
                            <button
                              className="grid size-10 place-items-center rounded-[12px] bg-tg-secondary text-tg-destructive"
                              aria-label={t("plan.delete")}
                              onClick={async () => (await confirmDialog(t("plan.delete"))) && void post({ action: "delete", id: r.id })}
                            >
                              <IconTrash className="size-[18px]" />
                            </button>
                          )}
                        </div>
                      ) : (
                        <button className="mt-1 text-[13px] font-bold text-tg-link" onClick={() => setMoving(r.id)}>{t("plan.changeDate")}</button>
                      )
                    )}
                  </div>
                </li>
              ))}
            </ul>
          </section>
        );
      })}

      <section className="section space-y-2 p-4">
        <h2 className="text-[16px] font-extrabold">{t("plan.addTitle")}</h2>
        <input className="field" value={draft.title} maxLength={200} placeholder={t("plan.addPh")} aria-label={t("plan.addTitle")} onChange={(e) => setDraft({ ...draft, title: e.target.value })} />
        <select className="field" value={draft.saved_id || data.applications[0]!.id} aria-label={t("plan.addFor")} onChange={(e) => setDraft({ ...draft, saved_id: e.target.value })}>
          {data.applications.map((a) => <option key={a.id} value={a.id}>{a.title}</option>)}
        </select>
        <input type="date" className="field" value={draft.due_on || data.today} aria-label={t("plan.addDate")} onChange={(e) => setDraft({ ...draft, due_on: e.target.value })} />
        <button className="tg-btn w-full bg-tg-button text-tg-button-text" disabled={!draft.title.trim()} onClick={() => void add()}>
          <IconPlus className="size-4" /> {t("plan.add")}
        </button>
      </section>
    </div>
  );
}
