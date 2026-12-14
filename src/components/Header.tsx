import { getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { Link } from "@/i18n/navigation";
import { getCurrentUser } from "@/lib/auth/session";
import { isPro } from "@/lib/pro";
import { telegramBotLink } from "@/lib/site";
import { BRAND } from "@/lib/brand";
import { logout } from "@/app/actions/auth";
import { CloseMenus } from "./CloseMenus";
import { LanguageSwitcher } from "./LanguageSwitcher";
import { Logo } from "./Logo";
import { ThemeToggle } from "./ThemeToggle";

export async function Header({ locale }: { locale: string }) {
  const t = await getTranslations("nav");
  const user = await getCurrentUser();
  const proUrl = isPro(user) ? null : telegramBotLink("pro");

  const main = [
    { href: "/catalog", label: t("catalog") },
    { href: "/calendar", label: t("calendar") },
    { href: "/exams", label: t("exams") },
    { href: "/trajectories", label: t("trajectories") },
    { href: "/stories", label: t("stories") },
  ];
  const personal = user
    ? [
        { href: "/tracker", label: t("tracker") },
        { href: "/plan", label: t("plan") },
        { href: "/teams", label: t("teams") },
        { href: "/portfolio", label: t("portfolio") },
        { href: "/apply-profile", label: t("applicant") },
        { href: "/profile", label: t("profile") },
        ...(user.role === "admin" ? [{ href: "/admin", label: t("admin") }] : []),
      ]
    : [];

  return (
    <header className="sticky top-0 z-30 px-3 pt-3 sm:px-4">
      <CloseMenus />
      <div className="mx-auto flex h-[60px] max-w-6xl items-center gap-3 rounded-[20px] bg-surface/85 px-3 shadow-[0_1px_2px_rgb(15_31_25/0.05),0_12px_32px_-18px_rgb(15_31_25/0.25)] ring-1 ring-stone-900/[0.04] backdrop-blur-xl sm:px-4">
        <Link href="/" className="flex items-center gap-2 text-ink" aria-label={BRAND}>
          <Logo className="h-8 w-8" />
          <span className="text-[17px] font-extrabold tracking-[-0.02em]">
            Go<span className="text-brand-600 dark:text-brand-300">Chance</span>
          </span>
        </Link>

        <nav className="mx-auto hidden items-center gap-0.5 xl:flex" aria-label="main">
          {[...main, ...personal.slice(0, 2)].map((i) => (
            <Link key={i.href} href={i.href} className="rounded-[10px] px-3 py-2 text-[14px] font-semibold whitespace-nowrap text-stone-600 transition-colors hover:bg-stone-100 hover:text-ink">
              {i.label}
            </Link>
          ))}
          {/* The rest of the personal pages fold into one menu so the bar fits on one line. */}
          {personal.length > 2 && (
            <details className="group relative">
              <summary className="flex cursor-pointer list-none items-center gap-1 rounded-[10px] px-3 py-2 text-[14px] font-semibold whitespace-nowrap text-stone-600 hover:bg-stone-100 hover:text-ink [&::-webkit-details-marker]:hidden">
                {t("profile")}
                <svg aria-hidden viewBox="0 0 20 20" className="size-3.5 transition-transform group-open:rotate-180" fill="currentColor"><path d="M5.2 7.5 10 12.3l4.8-4.8 1.1 1.1L10 14.5 4.1 8.6z" /></svg>
              </summary>
              <div className="absolute right-0 mt-3 w-60 rounded-[18px] bg-surface p-2 shadow-[0_24px_48px_-16px_rgb(15_31_25/0.3)] ring-1 ring-stone-900/5">
                {personal.slice(2).map((i) => (
                  <Link key={i.href} href={i.href} className="block rounded-[12px] px-3 py-2.5 text-[14px] font-semibold text-ink hover:bg-stone-100">
                    {i.label}
                  </Link>
                ))}
              </div>
            </details>
          )}
        </nav>

        <div className="ml-auto flex items-center gap-2 xl:ml-0">
          {proUrl && (
            <a href={proUrl} target="_blank" rel="noopener" title="GoChance Pro" className="inline-flex min-h-9 items-center gap-1 rounded-full bg-accent-400 px-3 text-[13px] font-extrabold whitespace-nowrap text-ink transition-transform hover:-translate-y-px">
              ⭐ Pro
            </a>
          )}
          <Suspense>
            <LanguageSwitcher />
          </Suspense>
          <ThemeToggle />
          {user ? (
            <form action={logout} className="hidden xl:block">
              <input type="hidden" name="locale" value={locale} />
              <button className="btn-secondary min-h-9 py-1">{t("logout")}</button>
            </form>
          ) : (
            <Link href="/login" className="btn-primary hidden min-h-10 px-4 xl:inline-flex">
              {t("login")}
            </Link>
          )}

          <details className="group relative xl:hidden">
            <summary className="grid size-10 cursor-pointer list-none place-items-center rounded-[12px] bg-stone-100 [&::-webkit-details-marker]:hidden">
              <span className="sr-only">{t("menu")}</span>
              <svg aria-hidden viewBox="0 0 20 20" className="h-5 w-5" fill="currentColor">
                <path d="M3 6h14v1.6H3zM3 12.4h14V14H3z" />
              </svg>
            </summary>
            <div className="absolute right-0 mt-3 w-64 rounded-[20px] bg-surface p-2 shadow-[0_24px_48px_-16px_rgb(15_31_25/0.3)] ring-1 ring-stone-900/5">
              {[{ href: "/", label: t("home") }, ...main, ...personal, { href: "/suggest", label: t("suggest") }].map((i) => (
                <Link key={i.href} href={i.href} className="block rounded-[12px] px-3 py-2.5 text-[15px] font-semibold text-ink hover:bg-stone-100">
                  {i.label}
                </Link>
              ))}
              <div className="mt-1 border-t border-stone-100 pt-2">
                {user ? (
                  <form action={logout}>
                    <input type="hidden" name="locale" value={locale} />
                    <button className="w-full rounded-[12px] px-3 py-2.5 text-left text-[15px] font-semibold text-stone-500 hover:bg-stone-100">{t("logout")}</button>
                  </form>
                ) : (
                  <Link href="/login" className="btn-primary w-full">
                    {t("login")}
                  </Link>
                )}
              </div>
            </div>
          </details>
        </div>
      </div>
    </header>
  );
}
