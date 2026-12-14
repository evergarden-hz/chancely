"use client";
import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { promoSnoozed, snoozePromo } from "@/lib/pro-promo";

/** A small, dismissible GoChance Pro card. Render it only for non-Pro users. */
export function ProPromo({ url }: { url: string | null }) {
  const t = useTranslations("pro");
  const [show, setShow] = useState(false);
  useEffect(() => setShow(!promoSnoozed()), []);
  if (!url || !show) return null;
  return (
    <section className="container-page mt-16" aria-label="GoChance Pro">
      <div className="flex flex-col gap-3 rounded-[18px] bg-brand-50 px-5 py-4 sm:flex-row sm:items-center sm:gap-5">
        <span aria-hidden className="text-[22px]">⭐</span>
        <p className="flex-1 text-[14px] leading-snug text-ink">
          <b className="font-extrabold">{t("promoTitle")}</b> {t("promoText")}
        </p>
        <div className="flex shrink-0 items-center gap-4">
          <a href={url} target="_blank" rel="noopener" className="text-[14px] font-extrabold text-brand-700 underline dark:text-brand-300">{t("cta")}</a>
          <button
            type="button"
            className="text-[13px] font-semibold text-muted hover:text-ink"
            onClick={() => {
              snoozePromo();
              setShow(false);
            }}
          >
            {t("promoHide")}
          </button>
        </div>
      </div>
    </section>
  );
}
