import { getTranslations } from "next-intl/server";
import { deadlineSummary } from "@/lib/deadline";
import type { T } from "@/lib/translator";
import type { MatchResult } from "@/lib/matching";
import type { Locale, PublicOpportunity } from "@/lib/types";
import { IconCheck } from "./icons";
import { DeadlineBadge, deadlineTone, MatchBadge as MatchBadgeView, TypeBadge } from "./ui/badges";

/** Server wrappers around the shared badges (src/components/ui/badges.tsx). */

export async function TypeChip({ type }: { type: string }) {
  const t = await getTranslations("type");
  return <TypeBadge type={type} label={t(type)} />;
}

/** One-line deadline summary: exact date + days left, rolling, usual month, or selection route. */
export async function DeadlineLine({ o, locale, compact = false }: { o: PublicOpportunity; locale: Locale; compact?: boolean }) {
  const t = await getTranslations();
  const { main, extra } = deadlineSummary(o, t as unknown as T, locale);
  return (
    <div className="flex flex-wrap items-center gap-x-2">
      {!compact && <span className="text-sm text-stone-500">{t("deadline.label")}:</span>}
      <DeadlineBadge main={main} extra={extra} tone={deadlineTone(o.deadline_state)} />
    </div>
  );
}

export async function MatchBadge({ match }: { match: MatchResult }) {
  const t = await getTranslations("reason");
  return <MatchBadgeView score={match.score} label={t("match", { score: match.score })} />;
}

export async function MatchReasons({ match }: { match: MatchResult }) {
  const t = await getTranslations();
  if (!match.reasons.length) return null;
  return (
    <ul className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-stone-600">
      {match.reasons.map((r) => (
        <li key={r.key} className="inline-flex items-center gap-1">
          <IconCheck className="size-3.5 text-open" />
          {r.key === "subject" && r.subject ? t("reason.subject", { subject: t(`subject.${r.subject}`) }) : t(`reason.${r.key}`)}
        </li>
      ))}
    </ul>
  );
}
