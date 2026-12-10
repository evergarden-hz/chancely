"use client";

import Link from "next/link";
import { useCallback, useEffect, useState, type ReactNode } from "react";
import { useTranslations } from "use-intl";
import type { TmaCard } from "@/lib/tma/present";
import { haptic } from "./telegram";
import { useTma } from "./TmaRoot";

const TYPE_STYLE: Record<string, string> = {
  olympiad: "bg-violet-500/15 text-violet-700 dark:text-violet-300",
  contest_grant: "bg-amber-500/15 text-amber-700 dark:text-amber-300",
  summer_program: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300",
  scholarship: "bg-sky-500/15 text-sky-700 dark:text-sky-300",
};
export const TYPE_EMOJI: Record<string, string> = { olympiad: "🏅", contest_grant: "🏆", summer_program: "☀️", scholarship: "🎓" };

export function TypeChip({ type }: { type: string }) {
  const t = useTranslations("type");
  return <span className={`rounded-md px-1.5 py-0.5 text-xs font-semibold ${TYPE_STYLE[type] ?? "bg-tg-hint/15 text-tg-hint"}`}>{TYPE_EMOJI[type]} {t(type)}</span>;
}

export function MatchBadge({ score }: { score: number }) {
  const t = useTranslations("reason");
  const tone = score >= 75 ? "bg-emerald-600" : score >= 50 ? "bg-tg-button" : "bg-tg-hint";
  return <span className={`rounded-md px-1.5 py-0.5 text-xs font-semibold text-white ${tone}`}>{t("match", { score })}</span>;
}

export function DeadlineText({ card, className = "" }: { card: Pick<TmaCard, "deadline" | "state">; className?: string }) {
  const urgent = card.state === "closing_soon";
  const open = card.state === "open" || urgent;
  return (
    <p className={`text-sm ${className}`}>
      <span className={open ? "font-medium" : "text-tg-hint"}>📅 {card.deadline.main}</span>
      {card.deadline.extra && (
        <span className={`ml-1.5 font-semibold ${urgent ? "text-red-600 dark:text-red-400" : "text-emerald-600 dark:text-emerald-400"}`}>· {card.deadline.extra}</span>
      )}
    </p>
  );
}

/** Catalog / tracker card. `onToggleSave` shows the ☆ button. */
export function OpportunityCard({ card, onToggleSave, children }: { card: TmaCard; onToggleSave?: () => void; children?: ReactNode }) {
  const t = useTranslations("tma");
  return (
    <article className="section relative p-3.5">
      <div className="flex items-start gap-2">
        <Link href={`/tma/o/${card.slug}`} className="min-w-0 flex-1" onClick={() => haptic.select()}>
          <div className="flex flex-wrap items-center gap-1.5">
            <TypeChip type={card.type} />
            {card.match && <MatchBadge score={card.match.score} />}
          </div>
          <h3 className="mt-1.5 text-[16px] leading-snug font-semibold">{card.title}</h3>
          {card.short && <p className="mt-1 line-clamp-2 text-sm text-tg-subtitle">{card.short}</p>}
          <DeadlineText card={card} className="mt-2" />
          <p className="hint mt-0.5">📍 {card.place}</p>
        </Link>
        {onToggleSave && (
          <button
            type="button"
            onClick={onToggleSave}
            aria-pressed={!!card.saved}
            aria-label={card.saved ? t("saved") : t("save")}
            className={`-mt-1 -mr-1 shrink-0 rounded-full p-2 text-2xl leading-none ${card.saved ? "text-amber-500" : "text-tg-hint"}`}
          >
            {card.saved ? "★" : "☆"}
          </button>
        )}
      </div>
      {children}
    </article>
  );
}

export function Spinner({ className = "" }: { className?: string }) {
  return (
    <div className={`flex justify-center py-10 ${className}`}>
      <span className="size-7 animate-spin rounded-full border-[3px] border-tg-hint/30 border-t-tg-button" />
    </div>
  );
}

export function ErrorBox({ onRetry }: { onRetry: () => void }) {
  const t = useTranslations("tma");
  return (
    <div className="section p-5 text-center">
      <p className="hint">{t("error")}</p>
      <button className="tg-btn mt-3 bg-tg-button text-tg-button-text" onClick={onRetry}>{t("retry")}</button>
    </div>
  );
}

export function Empty({ icon, text, action }: { icon: string; text: string; action?: ReactNode }) {
  return (
    <div className="section flex flex-col items-center gap-3 px-6 py-10 text-center">
      <span className="text-4xl" aria-hidden>{icon}</span>
      <p className="hint">{text}</p>
      {action}
    </div>
  );
}

/** GET a Mini App API path; `null` skips. */
export function useApiData<T>(path: string | null) {
  const { api } = useTma();
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState(false);
  const [loading, setLoading] = useState(!!path);

  const load = useCallback(async () => {
    if (!path) return;
    setLoading(true);
    setError(false);
    try {
      setData(await api<T>(path));
    } catch {
      setError(true);
    } finally {
      setLoading(false);
    }
  }, [api, path]);

  useEffect(() => {
    void load();
  }, [load]);

  return { data, setData, error, loading, reload: load };
}
