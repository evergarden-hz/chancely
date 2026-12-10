import { getTranslations } from "next-intl/server";
import { formatDate, monthName } from "@/lib/format";
import type { MatchResult } from "@/lib/matching";
import type { Locale, PublicOpportunity } from "@/lib/types";

const TYPE_STYLE: Record<string, string> = {
  olympiad: "bg-violet-100 text-violet-800",
  contest_grant: "bg-amber-100 text-amber-800",
  summer_program: "bg-emerald-100 text-emerald-800",
  scholarship: "bg-sky-100 text-sky-800",
};

export async function TypeChip({ type }: { type: string }) {
  const t = await getTranslations("type");
  return <span className={`chip ${TYPE_STYLE[type] ?? "bg-slate-100 text-slate-700"}`}>{t(type)}</span>;
}

const STATE_STYLE: Record<string, string> = {
  open: "text-emerald-700",
  closing_soon: "text-red-700",
  awaiting_next_cycle: "text-slate-600",
  closed: "text-slate-500",
  no_deadline: "text-slate-600",
};

/** One-line deadline summary: exact date + days left, rolling, usual month, or selection route. */
export async function DeadlineLine({ o, locale, compact = false }: { o: PublicOpportunity; locale: Locale; compact?: boolean }) {
  const t = await getTranslations();
  let main: string;
  let extra: string | null = null;
  if (o.application_deadline && o.days_left !== null && o.days_left >= 0) {
    main = formatDate(o.application_deadline, locale);
    extra = t("deadline.daysLeft", { days: o.days_left });
  } else if (o.application_deadline) {
    main = `${formatDate(o.application_deadline, locale)} · ${t("deadline.closed")}`;
  } else if (o.tags.includes("rolling")) {
    main = t("deadline.rolling");
  } else if (o.typical_deadline_month) {
    main = t("deadline.usually", { month: monthName(o.typical_deadline_month, locale, "inText") });
  } else if (o.application_mode !== "direct") {
    main = t(`mode.${o.application_mode}`);
  } else {
    main = t("deadline.none");
  }
  return (
    <p className={`text-sm ${STATE_STYLE[o.deadline_state] ?? ""}`}>
      {!compact && <span className="text-slate-500">{t("deadline.label")}: </span>}
      <span className="font-medium">{main}</span>
      {extra && <span className={`ml-1.5 chip ${o.deadline_state === "closing_soon" ? "bg-red-100 text-red-800" : "bg-emerald-100 text-emerald-800"}`}>{extra}</span>}
    </p>
  );
}

export async function MatchBadge({ match }: { match: MatchResult }) {
  const t = await getTranslations("reason");
  const tone = match.score >= 75 ? "bg-emerald-600" : match.score >= 50 ? "bg-brand-600" : "bg-slate-500";
  return <span className={`chip ${tone} text-white`}>{t("match", { score: match.score })}</span>;
}

export async function MatchReasons({ match }: { match: MatchResult }) {
  const t = await getTranslations();
  if (!match.reasons.length) return null;
  return (
    <ul className="flex flex-wrap gap-1.5">
      {match.reasons.map((r) => (
        <li key={r.key} className="chip bg-slate-100 text-slate-700">
          ✓ {r.key === "subject" && r.subject ? t("reason.subject", { subject: t(`subject.${r.subject}`) }) : t(`reason.${r.key}`)}
        </li>
      ))}
    </ul>
  );
}
