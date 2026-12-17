"use client";
import { useTranslations } from "next-intl";

/** "This is a Pro feature" + a link to /pro in the bot (payment is in Telegram Stars). */
export function ProNote({ url, text }: { url: string | null; text?: string }) {
  const t = useTranslations("pro");
  return (
    <p className="mt-3 rounded-[12px] bg-brand-50 px-3 py-2 text-[13px] font-semibold text-ink" role="note">
      ⭐ {text ?? t("upsell")}{" "}
      {url && <a href={url} target="_blank" rel="noopener" className="font-extrabold text-brand-700 underline dark:text-brand-300">{t("cta")}</a>}
    </p>
  );
}
