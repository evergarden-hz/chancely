"use client";

import Link from "next/link";
import { useCallback, useEffect, useState, type ReactNode } from "react";
import { useTranslations } from "use-intl";
import type { TmaCard } from "@/lib/tma/present";
import { IconPin, IconStar, IconStarFilled } from "@/components/icons";
import { DeadlineBadge, deadlineTone, MatchBadge as MatchBadgeView, TypeBadge } from "@/components/ui/badges";
import { Ticket, TypeLabel } from "@/components/ui/ticket";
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

/** Catalog / tracker card: the shared ticket in Telegram colours. `onToggleSave` shows the star. */
export function OpportunityCard({ card, onToggleSave, children }: { card: TmaCard; onToggleSave?: () => void; children?: ReactNode }) {
  const t = useTranslations();
  return (
    <div className="relative">
      <Ticket stub={card.deadline.stub} pageBg="bg-tg-secondary" edge="border-transparent" className="border-transparent bg-tg-section" compact>
        <div className="flex items-center gap-2 pr-8">
          <TypeLabel type={card.type} label={t(`type.${card.type}`)} />
          {card.match && <MatchBadge score={card.match.score} />}
        </div>
        <Link href={`/tma/o/${card.slug}`} className="text-[16px] leading-snug font-semibold after:absolute after:inset-0" onClick={() => haptic.select()}>
          {card.title}
        </Link>
        <p className="hint flex min-w-0 items-center gap-1 text-[13px]">
          <IconPin className="size-3.5 shrink-0" />
          <span className="truncate">{card.place}</span>
        </p>
        <p className="text-[13px] font-medium text-tg-subtitle">{card.deadline.main}</p>
        {children && <div className="relative z-[1]">{children}</div>}
      </Ticket>
      {onToggleSave && (
        <button
          type="button"
          onClick={onToggleSave}
          aria-pressed={!!card.saved}
          aria-label={card.saved ? t("tma.saved") : t("tma.save")}
          className={`absolute top-1.5 right-1.5 z-[2] grid size-10 place-items-center rounded-full transition-transform active:scale-90 ${card.saved ? "text-accent" : "text-tg-hint"}`}
        >
          {card.saved ? <IconStarFilled className="size-[22px]" /> : <IconStar className="size-[22px]" />}
        </button>
      )}
    </div>
  );
}

/** Screen title in the site's voice: heavy sans with one italic serif word. */
export function ScreenTitle({ eyebrow, children }: { eyebrow?: string; children: ReactNode }) {
  return (
    <header className="px-1 pt-1 pb-1">
      {eyebrow && <p className="text-[12px] font-extrabold tracking-[0.12em] text-accent uppercase">{eyebrow}</p>}
      <h1 className="mt-1 text-[32px] leading-[1] font-extrabold tracking-[-0.045em] [&_em]:font-display [&_em]:font-medium [&_em]:tracking-[-0.02em] [&_em]:text-tg-accent [&_em]:italic">{children}</h1>
    </header>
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

export function Empty({ icon, text, action }: { icon: ReactNode; text: string; action?: ReactNode }) {
  return (
    <div className="section flex flex-col items-center gap-3 px-6 py-10 text-center">
      <span className="grid size-16 place-items-center rounded-full bg-accent/12 text-accent [&_svg]:size-8" aria-hidden>{icon}</span>
      <p className="hint max-w-xs text-[15px]">{text}</p>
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
