"use client";

import { useTranslations } from "next-intl";
import { IconMoon, IconSun } from "./icons";

/**
 * Light / dark switch. The first paint already has the right theme (THEME_SCRIPT in the layout);
 * this only flips it and remembers the choice. Both icons are rendered and CSS picks one, so the
 * server HTML never depends on the visitor's theme.
 */
export function ThemeToggle() {
  const t = useTranslations("nav");
  return (
    <button
      type="button"
      aria-label={t("theme")}
      title={t("theme")}
      onClick={() => {
        const dark = document.documentElement.dataset.scheme !== "dark";
        if (dark) document.documentElement.dataset.scheme = "dark";
        else delete document.documentElement.dataset.scheme;
        try {
          localStorage.setItem("theme", dark ? "dark" : "light");
        } catch {
          /* private mode: the choice lasts for this page only */
        }
      }}
      className="grid size-9 shrink-0 place-items-center rounded-[11px] text-stone-600 transition-colors hover:bg-stone-100 hover:text-ink"
    >
      <IconMoon className="size-[18px] dark:hidden" />
      <IconSun className="hidden size-[18px] dark:block" />
    </button>
  );
}
