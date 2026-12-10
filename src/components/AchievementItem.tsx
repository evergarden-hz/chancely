"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";
import { deleteAchievement, removeProof } from "@/app/actions/portfolio";
import type { Achievement } from "@/lib/types";
import { AchievementForm } from "./AchievementForm";

export function AchievementItem({ a, dateLabel, today }: { a: Achievement; dateLabel: string; today: string }) {
  const t = useTranslations();
  const [editing, setEditing] = useState(false);

  if (editing) {
    return (
      <li className="card p-4">
        <AchievementForm initial={a} today={today} onDone={() => setEditing(false)} />
        <button onClick={() => setEditing(false)} className="btn-secondary mt-3">{t("portfolio.cancel")}</button>
      </li>
    );
  }

  return (
    <li className="card p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="font-semibold">{a.title}</p>
          <p className="mt-0.5 text-xs text-slate-500">
            {[t(`achievementType.${a.type}`), a.level ? t(`level.${a.level}`) : null, dateLabel || null].filter(Boolean).join(" · ")}
          </p>
        </div>
        {a.result && <span className="chip bg-emerald-50 text-emerald-800">{a.result}</span>}
      </div>
      {a.description && <p className="prose-text mt-2 text-sm">{a.description}</p>}
      <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3 text-sm">
        {a.proof_file_path && (
          <>
            <a href={`/api/proofs/${a.id}`} target="_blank" rel="noopener" className="rounded-lg bg-slate-100 px-2.5 py-1 font-medium text-slate-700 hover:bg-slate-200">
              📎 {a.proof_file_name ?? t("portfolio.viewProof")}
            </a>
            <form action={removeProof}>
              <input type="hidden" name="id" value={a.id} />
              <button className="rounded-lg px-2 py-1 text-xs text-slate-500 hover:text-red-700">{t("portfolio.removeProof")}</button>
            </form>
          </>
        )}
        <button onClick={() => setEditing(true)} className="ml-auto rounded-lg px-2.5 py-1 font-medium text-brand-700 hover:bg-brand-50">{t("portfolio.edit")}</button>
        <form action={deleteAchievement} onSubmit={(e) => { if (!confirm(t("portfolio.delete") + "?")) e.preventDefault(); }}>
          <input type="hidden" name="id" value={a.id} />
          <button className="rounded-lg px-2.5 py-1 text-slate-500 hover:bg-red-50 hover:text-red-700">{t("portfolio.delete")}</button>
        </form>
      </div>
    </li>
  );
}
