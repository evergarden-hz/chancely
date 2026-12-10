"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";
import { deleteAchievement, removeProof } from "@/app/actions/portfolio";
import type { Achievement } from "@/lib/types";
import { AchievementForm } from "./AchievementForm";
import { IconFile, IconTrash } from "./icons";

export function AchievementItem({ a, dateLabel, today }: { a: Achievement; dateLabel: string; today: string }) {
  const t = useTranslations();
  const [editing, setEditing] = useState(false);

  if (editing) {
    return (
      <li className="surface p-5">
        <AchievementForm initial={a} today={today} onDone={() => setEditing(false)} />
        <button onClick={() => setEditing(false)} className="btn-secondary mt-3 rounded-[14px]">{t("portfolio.cancel")}</button>
      </li>
    );
  }

  const tone = TONE[a.type] ?? TONE.other!;
  return (
    <li className="group flex gap-4 rounded-[22px] bg-white p-4 shadow-[0_1px_2px_rgb(15_31_25/0.04),0_10px_30px_-20px_rgb(15_31_25/0.25)] sm:p-5">
      <span className={`grid size-12 shrink-0 place-items-center rounded-[16px] ${tone}`}>
        <Medal className="size-6" />
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="text-[16px] font-extrabold tracking-[-0.02em] text-ink">{a.title}</p>
            <p className="mt-0.5 text-[13px] text-muted">
              {[t(`achievementType.${a.type}`), a.level ? t(`level.${a.level}`) : null, dateLabel || null].filter(Boolean).join(" · ")}
            </p>
          </div>
          {a.result && <span className="rounded-full bg-accent-100 px-3 py-1 text-[13px] font-bold text-accent-600">{a.result}</span>}
        </div>
        {a.description && <p className="prose-text mt-2 text-[14px]">{a.description}</p>}
        <div className="mt-3 flex flex-wrap items-center gap-1.5 text-[13px] font-bold">
          {a.proof_file_path && (
            <>
              <a href={`/api/proofs/${a.id}`} target="_blank" rel="noopener" className="inline-flex max-w-full items-center gap-1.5 rounded-full bg-stone-100 px-3 py-1 text-ink hover:bg-stone-200">
                <IconFile className="size-3.5 shrink-0" /> <span className="truncate">{a.proof_file_name ?? t("portfolio.viewProof")}</span>
              </a>
              <form action={removeProof}>
                <input type="hidden" name="id" value={a.id} />
                <button className="rounded-full px-2 py-1 text-[12px] text-stone-400 hover:text-red-700">{t("portfolio.removeProof")}</button>
              </form>
            </>
          )}
          <button onClick={() => setEditing(true)} className="ml-auto rounded-full px-3 py-1 text-brand-700 hover:bg-brand-50">{t("portfolio.edit")}</button>
          <form action={deleteAchievement} onSubmit={(e) => { if (!confirm(t("portfolio.delete") + "?")) e.preventDefault(); }}>
            <input type="hidden" name="id" value={a.id} />
            <button className="grid size-7 place-items-center rounded-full text-stone-400 hover:bg-red-50 hover:text-red-700" aria-label={t("portfolio.delete")} title={t("portfolio.delete")}>
              <IconTrash className="size-4" />
            </button>
          </form>
        </div>
      </div>
    </li>
  );
}

const TONE: Record<string, string> = {
  olympiad: "bg-olympiad-soft text-olympiad",
  contest: "bg-contest-soft text-contest",
  project: "bg-brand-50 text-brand-700",
  volunteering: "bg-open-soft text-open",
  course: "bg-summer-soft text-summer",
  other: "bg-stone-100 text-stone-500",
};

function Medal({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden>
      <path d="M8 3h8l-2.5 6h-3z" />
      <circle cx="12" cy="15" r="6" />
      <path d="m12 12.2.9 1.8 2 .3-1.45 1.4.35 2-1.8-.95-1.8.95.35-2L9.1 14.3l2-.3z" fill="currentColor" stroke="none" />
    </svg>
  );
}
