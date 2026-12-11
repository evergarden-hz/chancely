import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { BRAND } from "@/lib/brand";
import { telegramBotLink } from "@/lib/site";
import { Logo } from "./Logo";

export async function Footer() {
  const t = await getTranslations();
  const tg = telegramBotLink();
  const cols: { title: string; links: { href: string; label: string; external?: boolean }[] }[] = [
    { title: t("footer.service"), links: [{ href: "/catalog", label: t("nav.catalog") }, { href: "/calendar", label: t("nav.calendar") }, { href: "/suggest", label: t("nav.suggest") }] },
    { title: t("footer.you"), links: [{ href: "/tracker", label: t("nav.tracker") }, { href: "/portfolio", label: t("nav.portfolio") }, { href: "/apply-profile", label: t("nav.applicant") }, { href: "/profile", label: t("nav.profile") }] },
    { title: t("footer.project"), links: [{ href: "/privacy", label: t("nav.privacy") }, ...(tg ? [{ href: tg, label: t("footer.bot"), external: true }] : [])] },
  ];
  return (
    <footer className="mt-24 overflow-hidden">
      <div className="container-page grid gap-10 pb-6 sm:grid-cols-[1.4fr_repeat(3,1fr)]">
        <div>
          <Link href="/" className="flex items-center gap-2 text-ink">
            <Logo className="h-8 w-8" />
            <span className="text-[17px] font-extrabold tracking-[-0.02em]">Go<span className="text-brand-600 dark:text-brand-300">Chance</span></span>
          </Link>
          <p className="mt-3 max-w-xs text-[13px] leading-relaxed text-muted">{t("footer.about", { brand: BRAND })}</p>
        </div>
        {cols.map((c) => (
          <nav key={c.title} aria-label={c.title}>
            <p className="text-[13px] font-extrabold text-ink">{c.title}</p>
            <ul className="mt-3 space-y-2.5">
              {c.links.map((l) => (
                <li key={l.href}>
                  {l.external ? (
                    <a href={l.href} target="_blank" rel="noopener noreferrer" className="text-[14px] text-muted hover:text-ink">{l.label}</a>
                  ) : (
                    <Link href={l.href} className="text-[14px] text-muted hover:text-ink">{l.label}</Link>
                  )}
                </li>
              ))}
            </ul>
          </nav>
        ))}
      </div>
      <p
        aria-hidden
        className="pointer-events-none -mb-[0.18em] text-center text-[22vw] leading-none font-extrabold tracking-[-0.06em] text-transparent select-none [-webkit-text-stroke:1.5px_rgb(42_122_93/0.28)] lg:text-[250px]"
      >
        {BRAND}
      </p>
    </footer>
  );
}
