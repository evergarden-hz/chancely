"use client";

import Link from "next/link";
import { useState } from "react";
import { useTranslations } from "use-intl";
import { IconCheck, IconChevronRight } from "@/components/icons";
import type { TrajectoryView } from "@/lib/trajectories-view";
import { haptic } from "../telegram";
import { useMainButton, useTma } from "../TmaRoot";
import { ErrorBox, ScreenTitle, Spinner, useApiData } from "../ui";

type List = { list: { slug: string; title: string; summary: string; steps: number; enrolled: boolean }[] };

/** Ready-made trajectories in the Mini App: the list, and one trajectory by half-year with "Add to my plan". */
export default function TrajectoriesScreen() {
  const t = useTranslations("trajectories");
  const { api } = useTma();
  const { data, error, loading, reload } = useApiData<List>("/api/tma/trajectories");
  const [open, setOpen] = useState<TrajectoryView | null>(null);
  const [busy, setBusy] = useState(false);

  async function show(slug: string) {
    haptic.select();
    setOpen((await api<{ trajectory: TrajectoryView }>(`/api/tma/trajectories?slug=${slug}`)).trajectory);
  }
  async function enroll(on: boolean) {
    if (!open) return;
    setBusy(true);
    try {
      setOpen((await api<{ trajectory: TrajectoryView }>("/api/tma/trajectories", { method: "POST", body: { slug: open.slug, on } })).trajectory);
      haptic.success();
      void reload();
    } catch {
      haptic.error();
    } finally {
      setBusy(false);
    }
  }
  useMainButton(open && !open.enrolled && !open.finished ? { text: t("add"), onClick: () => void enroll(true), progress: busy } : null);

  if (error) return <ErrorBox onRetry={() => void reload()} />;
  if (loading && !data) return <Spinner />;

  if (open)
    return (
      <div className="space-y-4">
        <button className="text-[14px] font-bold text-tg-link" onClick={() => setOpen(null)}>← {t("back")}</button>
        <ScreenTitle eyebrow={t("eyebrow")}>{open.title}</ScreenTitle>
        <p className="hint px-1 text-[13px]">{open.summary}</p>
        {open.variesByYear && <p className="hint px-1 text-[12px]">{t("varies")}</p>}
        {open.enrolled && (
          <div className="section flex items-center justify-between p-3.5">
            <span className="flex items-center gap-2 font-bold text-open"><IconCheck className="size-5" /> {t("added")}</span>
            <button className="text-[13px] font-bold text-tg-hint" onClick={() => void enroll(false)}>{t("leave")}</button>
          </div>
        )}
        {open.terms.map((term) => (
          <section key={term.term} className={term.past ? "opacity-55" : ""}>
            <h2 className="mb-1.5 px-1 text-[13px] font-extrabold tracking-[0.04em] text-tg-hint uppercase">{t(`t${term.term}`)}</h2>
            <ul className="section divide-y divide-tg-separator/60">
              {term.steps.map((s, i) => (
                <li key={i} className="p-3.5 text-[14px]">
                  {s.kind === "opp" && s.href ? <Link href={`/tma/o/${s.href.split("/").pop()}`} className="font-semibold">{s.title}</Link> : s.kind === "exam" ? <Link href="/tma/exams" className="font-semibold">{s.title}</Link> : <p>{s.title}</p>}
                  {(s.detail || s.saved) && <p className="hint mt-0.5 text-[12px]">{s.detail}{s.saved && ` · ${t("saved")}`}</p>}
                </li>
              ))}
            </ul>
          </section>
        ))}
        {!open.enrolled && <p className="hint px-1 text-[12px]">{t("addHint")}</p>}
      </div>
    );

  return (
    <div className="space-y-3">
      <ScreenTitle eyebrow={t("eyebrow")}>{t.rich("titleRich", { em: (c) => <em>{c}</em> })}</ScreenTitle>
      <ul className="section divide-y divide-tg-separator/60">
        {data?.list.map((x) => (
          <li key={x.slug}>
            <button onClick={() => void show(x.slug)} className="flex w-full items-center gap-3 p-4 text-left">
              <span className="min-w-0 flex-1">
                <span className="block text-[15px] font-extrabold">{x.title}</span>
                <span className="hint block text-[12px]">{x.summary}</span>
                {x.enrolled && <span className="mt-1 inline-block text-[12px] font-bold text-open">{t("mine")}</span>}
              </span>
              <IconChevronRight className="size-5 shrink-0 text-tg-hint" />
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
