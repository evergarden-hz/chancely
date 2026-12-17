/**
 * The "ticket": GoChance's card. A stub on the left carries the deadline as one big number
 * (days left, or the usual month), the body carries the rest. Shared by the website and the Mini App:
 * callers pass colours for the card (pageBg and edge are kept for callers, no longer drawn).
 */
import type { ReactNode } from "react";
import type { DeadlineStub } from "@/lib/deadline";
import { TYPE_ICON } from "../icons";

const STUB_TONE: Record<DeadlineStub["tone"], string> = {
  urgent: "text-urgent",
  open: "text-ink",
  muted: "text-stone-400",
};

export function Ticket({
  stub,
  children,
  className = "",
  pageBg,
  edge,
  compact = false,
}: {
  stub: DeadlineStub;
  children: ReactNode;
  /** Card surface + border, e.g. "bg-surface border-stone-200". */
  className?: string;
  /** Background behind the card, used for the notches, e.g. "bg-paper". */
  pageBg: string;
  /** Border colour of the notches, matching the card border, e.g. "border-stone-200". */
  edge: string;
  compact?: boolean;
}) {
  return (
    <article className={`group relative flex min-w-0 overflow-hidden rounded-none border ${className}`}>
      <div className={`relative flex shrink-0 flex-col items-center justify-center px-2 text-center ${compact ? "w-[76px] py-3" : "w-[78px] py-4 sm:w-[92px]"} ${STUB_TONE[stub.tone]}`}>
        <span className={`font-serif leading-none font-normal tracking-[-0.04em] tabular-nums ${stub.value.length > 3 ? "text-[22px]" : compact ? "text-[30px]" : "text-[34px] sm:text-[42px]"}`}>
          {stub.value}
        </span>
        <span className="mt-1.5 font-serif text-[12px] leading-tight italic opacity-80">{stub.unit}</span>
        {/* perforation */}
        <span aria-hidden className="absolute inset-y-3 right-0 border-r border-dashed border-edge-strong" />
      </div>
      <div className={`flex min-w-0 flex-1 flex-col ${compact ? "gap-1 py-3 pr-3 pl-3.5" : "gap-1.5 py-4 pr-4 pl-4 sm:pl-5"}`}>{children}</div>
    </article>
  );
}

const TYPE_TEXT: Record<string, string> = {
  olympiad: "text-olympiad",
  contest_grant: "text-contest",
  summer_program: "text-summer",
  scholarship: "text-scholarship",
};

/** Small caps type line: "◎ SCHOLARSHIP". */
export function TypeLabel({ type, label }: { type: string; label: string }) {
  const Icon = TYPE_ICON[type as keyof typeof TYPE_ICON];
  return (
    <span className={`inline-flex items-center gap-1.5 text-[11px] font-semibold tracking-[0.08em] uppercase ${TYPE_TEXT[type] ?? "text-stone-500"}`}>
      {Icon && <Icon className="size-3.5" />}
      {label}
    </span>
  );
}
