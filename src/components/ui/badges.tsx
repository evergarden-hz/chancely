/**
 * Badges shared by the website and the Mini App. Purely presentational: callers pass translated text,
 * so these work in server components (getTranslations) and client ones (useTranslations) alike.
 * Colours come from src/app/tokens.css; dark variants follow [data-scheme="dark"] (Mini App only).
 */
import { IconCalendar, IconSparkle, TYPE_ICON } from "../icons";

const TYPE_TONE: Record<string, string> = {
  olympiad: "bg-olympiad-soft text-olympiad",
  contest_grant: "bg-contest-soft text-contest",
  summer_program: "bg-summer-soft text-summer",
  scholarship: "bg-scholarship-soft text-scholarship",
};

export function TypeBadge({ type, label }: { type: string; label: string }) {
  const Icon = TYPE_ICON[type as keyof typeof TYPE_ICON];
  return (
    <span className={`inline-flex items-center gap-1 rounded-full py-0.5 pr-2.5 pl-2 text-xs font-semibold ${TYPE_TONE[type] ?? "bg-stone-500/10 text-stone-600"}`}>
      {Icon && <Icon className="size-3.5" />}
      {label}
    </span>
  );
}

/** "86% match": a small meter, strong only when the match is strong. */
export function MatchBadge({ score, label }: { score: number; label: string }) {
  const tone = score >= 75 ? "bg-open-soft text-open" : score >= 50 ? "bg-stone-500/10 text-stone-700 dark:text-stone-200" : "bg-stone-500/8 text-stone-500 dark:text-stone-400";
  return (
    <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold tabular-nums ${tone}`}>
      <IconSparkle className="size-3.5" />
      {label}
    </span>
  );
}

/** Small flag chip: "Free", "Full funding", "Needs checking". */
export function FlagBadge({ label, tone = "open" }: { label: string; tone?: "open" | "warn" | "muted" }) {
  const cls = tone === "open" ? "bg-open-soft text-open" : tone === "warn" ? "bg-contest-soft text-contest" : "bg-stone-500/10 text-stone-600";
  return <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${cls}`}>{label}</span>;
}

export type DeadlineTone = "urgent" | "open" | "muted";

/** Deadline tone from the opportunity's computed deadline state. */
export function deadlineTone(state: string): DeadlineTone {
  return state === "closing_soon" ? "urgent" : state === "open" ? "open" : "muted";
}

/** Date (or "usually in March") plus a "22 days left" pill. */
export function DeadlineBadge({ main, extra, tone, className = "" }: { main: string; extra?: string | null; tone: DeadlineTone; className?: string }) {
  const pill = tone === "urgent" ? "bg-urgent-soft text-urgent" : "bg-open-soft text-open";
  return (
    <p className={`flex flex-wrap items-center gap-x-2 gap-y-1 text-sm ${className}`}>
      <span className={`inline-flex items-center gap-1.5 ${tone === "muted" ? "opacity-70" : "font-medium"}`}>
        <IconCalendar className="size-4 shrink-0 opacity-60" />
        {main}
      </span>
      {extra && <span className={`rounded-full px-2 py-0.5 text-xs font-semibold tabular-nums ${pill}`}>{extra}</span>}
    </p>
  );
}
