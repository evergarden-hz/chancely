"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";
import { IconCheck, IconCopy } from "./icons";

/** A value from "Data for applications" with one-tap copy, for pasting into a programme's form. */
export function CopyField({ label, value }: { label: string; value: string | null }) {
  const t = useTranslations("prepare");
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      disabled={!value}
      onClick={async () => {
        if (!value) return;
        await navigator.clipboard.writeText(value).catch(() => undefined);
        setCopied(true);
        setTimeout(() => setCopied(false), 1500);
      }}
      className="group flex w-full items-center gap-3 rounded-[14px] bg-stone-50 px-4 py-3 text-left transition-colors hover:bg-brand-50 disabled:cursor-default disabled:hover:bg-stone-50"
    >
      <span className="min-w-0 flex-1">
        <span className="block text-[12px] font-bold text-muted">{label}</span>
        <span className={`block truncate text-[15px] font-semibold ${value ? "text-ink" : "text-stone-400"}`}>{value ?? t("notFilled")}</span>
      </span>
      {value && (
        <span className="flex shrink-0 items-center gap-1 text-[12px] font-bold text-brand-700 dark:text-brand-300" aria-live="polite">
          {copied ? <IconCheck className="size-4" /> : <IconCopy className="size-4" />}
          <span className="sr-only sm:not-sr-only">{copied ? t("copied") : t("copy")}</span>
        </span>
      )}
    </button>
  );
}
