"use client";

import { useLocale, useTranslations } from "next-intl";
import { useSearchParams } from "next/navigation";
import { usePathname, useRouter } from "@/i18n/navigation";
import { LOCALES } from "@/lib/constants";

const LABEL: Record<string, string> = { uz: "Oʻzb", ru: "Рус", en: "Eng" };

export function LanguageSwitcher() {
  const locale = useLocale();
  const t = useTranslations("nav");
  const pathname = usePathname();
  const router = useRouter();
  const search = useSearchParams();

  return (
    <label className="relative inline-flex items-center">
      <span className="sr-only">{t("language")}</span>
      <select
        className="min-h-9 cursor-pointer appearance-none rounded-lg border border-slate-300 bg-white py-1 pr-7 pl-2.5 text-sm font-medium"
        value={locale}
        onChange={(e) => {
          const qs = search.toString();
          router.replace(qs ? `${pathname}?${qs}` : pathname, { locale: e.target.value });
        }}
      >
        {LOCALES.map((l) => (
          <option key={l} value={l}>
            {LABEL[l]}
          </option>
        ))}
      </select>
      <span aria-hidden className="pointer-events-none absolute right-2 text-xs text-slate-500">▾</span>
    </label>
  );
}
