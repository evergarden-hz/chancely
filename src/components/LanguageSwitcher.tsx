"use client";

import { useLocale, useTranslations } from "next-intl";
import { useSearchParams } from "next/navigation";
import { usePathname, useRouter } from "@/i18n/navigation";
import { LOCALES } from "@/lib/constants";

/** UZ · RU · EN segmented switch. */
export function LanguageSwitcher() {
  const locale = useLocale();
  const t = useTranslations("nav");
  const pathname = usePathname();
  const router = useRouter();
  const search = useSearchParams();

  return (
    <div role="group" aria-label={t("language")} className="flex rounded-[11px] bg-stone-100 p-[3px]">
      {LOCALES.map((l) => (
        <button
          key={l}
          type="button"
          aria-pressed={l === locale}
          onClick={() => {
            if (l === locale) return;
            const qs = search.toString();
            router.replace(qs ? `${pathname}?${qs}` : pathname, { locale: l });
          }}
          className={`rounded-[8px] px-2 py-1 text-[11px] font-extrabold tracking-wide uppercase transition-colors ${
            l === locale ? "bg-brand-700 text-white shadow-sm" : "text-stone-500 hover:text-ink"
          }`}
        >
          {l}
        </button>
      ))}
    </div>
  );
}
