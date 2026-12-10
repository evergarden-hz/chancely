"use client";

import Link from "next/link";
import { useCallback, useEffect, useState, type ReactNode } from "react";
import { useTranslations } from "use-intl";
import type { TmaCard } from "@/lib/tma/present";
import { IconPin, IconStar, IconStarFilled } from "@/components/icons";
import { DeadlineBadge, deadlineTone, MatchBadge as MatchBadgeView, TypeBadge } from "@/components/ui/badges";
import { haptic } from "./telegram";
import { useTma } from "./TmaRoot";

export function TypeChip({ type }: { type: string }) {
  const t = useTranslations("type");
  return <TypeBadge type={type} label={t(type)} />;
}

export function MatchBadge({ score }: { score: number }) {
  const t = useTranslations("reason");
  return <MatchBadgeView score={score} label={t("match", { score })} />;
}

export function DeadlineText({ card, className = "" }: { card: Pick<TmaCard, "deadline" | "state">; className?: string }) {
  return <DeadlineBadge main={card.deadline.main} extra={card.deadline.extra} tone={deadlineTone(card.state)} className={className} />;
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
          <p className="hint mt-1.5 flex items-center gap-1.5"><IconPin className="size-3.5 shrink-0" /><span className="truncate">{card.place}</span></p>
        </Link>
        {onToggleSave && (
          <button
            type="button"
            onClick={onToggleSave}
            aria-pressed={!!card.saved}
            aria-label={card.saved ? t("saved") : t("save")}
            className={`-mt-1.5 -mr-1.5 shrink-0 rounded-full p-2 transition-transform active:scale-90 ${card.saved ? "text-accent" : "text-tg-hint"}`}
          >
            {card.saved ? <IconStarFilled className="size-6" /> : <IconStar className="size-6" />}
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
