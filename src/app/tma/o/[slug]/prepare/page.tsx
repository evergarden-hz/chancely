"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import { useTranslations } from "use-intl";
import { IconCheck, IconCircle, IconClock, IconCopy } from "@/components/icons";
import type { ItemStatus } from "@/lib/prepare";
import type { PrepareView } from "@/lib/prepare-view";
import { haptic, openLink } from "../../../telegram";
import { useMainButton } from "../../../TmaRoot";
import { ErrorBox, ScreenTitle, Spinner, useApiData } from "../../../ui";

const TONE: Record<ItemStatus, string> = {
  ok: "bg-open-soft text-open",
  manual: "bg-tg-hint/12 text-tg-subtitle",
  optional: "bg-tg-hint/12 text-tg-subtitle",
  partial: "bg-contest-soft text-contest",
  over: "bg-contest-soft text-contest",
  missing: "bg-urgent-soft text-urgent",
  low: "bg-urgent-soft text-urgent",
  expired: "bg-urgent-soft text-urgent",
};

/** "Prepare the application" in the Mini App; the server builds the same view as on the site. */
export default function PrepareScreen() {
  const t = useTranslations();
  const { slug } = useParams<{ slug: string }>();
  const { data, error, reload } = useApiData<PrepareView & { title: string; applyUrl: string }>(`/api/tma/opportunities/${slug}/prepare`);
  const [copied, setCopied] = useState<number | null>(null);

  useMainButton(data ? { text: t("prepare.goApply"), onClick: () => openLink(data.applyUrl) } : null);

  if (error) return <ErrorBox onRetry={() => void reload()} />;
  if (!data) return <Spinner />;

  async function copy(i: number, value: string) {
    await navigator.clipboard.writeText(value).catch(() => undefined);
    haptic.success();
    setCopied(i);
    setTimeout(() => setCopied(null), 1500);
  }

  return (
    <div className="space-y-3">
      <ScreenTitle eyebrow={t("prepare.title")}>{data.title}</ScreenTitle>
      <p className="hint px-1 text-[13px]">{t("prepare.lead")}</p>

      <section className="section p-4">
        <div className="flex items-baseline justify-between gap-2">
          <h2 className="text-[18px] font-extrabold tracking-[-0.02em]">{t("prepare.requirements")}</h2>
          {data.rows && <span className="hint text-[13px] font-bold tabular-nums">{t("prepare.ready", { done: data.done, total: data.total })}</span>}
        </div>
        {data.rows ? (
          <>
            <ul className="mt-2 divide-y divide-tg-separator/60">
              {data.rows.map((r, i) => (
                <li key={i} className="flex gap-2.5 py-3">
                  <span className={`mt-0.5 grid size-6 shrink-0 place-items-center rounded-full ${TONE[r.status]}`}>
                    {r.status === "ok" ? <IconCheck className="size-3.5" /> : r.status === "manual" || r.status === "optional" ? <IconCircle className="size-3" /> : <IconClock className="size-3.5" />}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-[14px] font-semibold">{r.title}</p>
                    {r.detail && <p className="hint text-[12px]">{r.detail}</p>}
                    <div className="mt-1 flex flex-wrap items-center gap-2">
                      <span className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${TONE[r.status]}`}>{t(`prepStatus.${r.status}`)}</span>
                      {r.fix && (
                        <Link href={r.fix === "portfolio" ? "/tma/portfolio" : "/tma/apply"} className="text-[12px] font-bold text-tg-link" onClick={() => haptic.select()}>
                          {t("prepare.fix")}
                        </Link>
                      )}
                    </div>
                  </div>
                </li>
              ))}
            </ul>
            {data.notes && (
              <div className="mt-2 rounded-[14px] bg-accent/12 p-3">
                <p className="text-[12px] font-extrabold text-accent">{t("prepare.notes")}</p>
                <p className="mt-1 text-[13px] leading-relaxed">{data.notes}</p>
              </div>
            )}
            {data.checkedOn && <p className="hint mt-2 text-[12px]">{t("prepare.checked", { date: data.checkedOn })}</p>}
          </>
        ) : (
          <p className="hint mt-2 text-[14px]">{t("prepare.noRequirements")}</p>
        )}
      </section>

      <section className="section p-4">
        <h2 className="text-[18px] font-extrabold tracking-[-0.02em]">{t("prepare.fields")}</h2>
        <p className="hint text-[12px]">{t("prepare.fieldsHint")}</p>
        <div className="mt-3 grid grid-cols-[minmax(0,1fr)] gap-1.5">
          {data.fields.map(([label, value], i) => (
            <button
              key={i}
              disabled={!value}
              onClick={() => value && void copy(i, value)}
              className="flex items-center gap-3 rounded-[12px] bg-tg-secondary px-3 py-2.5 text-left"
            >
              <span className="min-w-0 flex-1">
                <span className="hint block text-[11px] font-bold">{label}</span>
                <span className={`block truncate text-[14px] font-semibold ${value ? "" : "text-tg-hint"}`}>{value ?? t("prepare.notFilled")}</span>
              </span>
              {value && (copied === i ? <IconCheck className="size-4 shrink-0 text-open" /> : <IconCopy className="size-4 shrink-0 text-tg-link" />)}
            </button>
          ))}
        </div>
        <Link href="/tma/apply" className="mt-3 inline-block text-[13px] font-bold text-tg-link">{t("prepare.fix")} →</Link>
      </section>
    </div>
  );
}
