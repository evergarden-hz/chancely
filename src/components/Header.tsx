import { getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { Link } from "@/i18n/navigation";
import { getCurrentUser } from "@/lib/auth/session";
import { BRAND } from "@/lib/brand";
import { logout } from "@/app/actions/auth";
import { LanguageSwitcher } from "./LanguageSwitcher";
import { Logo } from "./Logo";

export async function Header({ locale }: { locale: string }) {
  const t = await getTranslations("nav");
  const user = await getCurrentUser();

  const main = [
    { href: "/catalog", label: t("catalog") },
    { href: "/calendar", label: t("calendar") },
  ];
  const personal = user
    ? [
        { href: "/tracker", label: t("tracker") },
        { href: "/portfolio", label: t("portfolio") },
        { href: "/profile", label: t("profile") },
        ...(user.role === "admin" ? [{ href: "/admin", label: t("admin") }] : []),
      ]
    : [];

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/90 backdrop-blur">
      <div className="container-page flex h-14 items-center gap-3">
        <Link href="/" className="flex items-center gap-2 font-bold text-slate-900" aria-label={BRAND}>
          <Logo className="h-7 w-7" />
          <span className="text-lg tracking-tight">{BRAND}</span>
        </Link>

        <nav className="ml-4 hidden items-center gap-1 md:flex" aria-label="main">
          {[...main, ...personal].map((i) => (
            <Link key={i.href} href={i.href} className="rounded-lg px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100">
              {i.label}
            </Link>
          ))}
        </nav>

        <div className="ml-auto flex items-center gap-2">
          <Suspense>
            <LanguageSwitcher />
          </Suspense>
          {user ? (
            <form action={logout} className="hidden md:block">
              <input type="hidden" name="locale" value={locale} />
              <button className="btn-secondary min-h-9 py-1">{t("logout")}</button>
            </form>
          ) : (
            <Link href="/login" className="btn-primary hidden min-h-9 py-1 md:inline-flex">
              {t("login")}
            </Link>
          )}

          <details className="group relative md:hidden">
            <summary className="flex min-h-9 cursor-pointer list-none items-center rounded-lg border border-slate-300 px-3 text-sm font-medium [&::-webkit-details-marker]:hidden">
              <span className="sr-only">{t("menu")}</span>
              <svg aria-hidden viewBox="0 0 20 20" className="h-5 w-5" fill="currentColor">
                <path d="M3 5h14v2H3zM3 9h14v2H3zM3 13h14v2H3z" />
              </svg>
            </summary>
            <div className="absolute right-0 mt-2 w-60 rounded-2xl border border-slate-200 bg-white p-2 shadow-lg">
              {[{ href: "/", label: t("home") }, ...main, ...personal, { href: "/suggest", label: t("suggest") }].map((i) => (
                <Link key={i.href} href={i.href} className="block rounded-lg px-3 py-2.5 text-sm font-medium hover:bg-slate-100">
                  {i.label}
                </Link>
              ))}
              <div className="mt-1 border-t border-slate-100 pt-2">
                {user ? (
                  <form action={logout}>
                    <input type="hidden" name="locale" value={locale} />
                    <button className="w-full rounded-lg px-3 py-2.5 text-left text-sm font-medium text-slate-600 hover:bg-slate-100">{t("logout")}</button>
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
