import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { BRAND } from "@/lib/brand";
import { telegramBotLink } from "@/lib/site";
import { Wordmark } from "./Logo";

export async function Footer() {
  const t = await getTranslations();
  const tg = telegramBotLink();
  const cols: { title: string; links: { href: string; label: string; external?: boolean }[] }[] = [
    { title: t("footer.service"), links: [{ href: "/catalog", label: t("nav.catalog") }, { href: "/calendar", label: t("nav.calendar") }, { href: "/suggest", label: t("nav.suggest") }] },
    { title: t("footer.you"), links: [{ href: "/tracker", label: t("nav.tracker") }, { href: "/portfolio", label: t("nav.portfolio") }, { href: "/apply-profile", label: t("nav.applicant") }, { href: "/profile", label: t("nav.profile") }] },
    { title: t("footer.project"), links: [{ href: "/privacy", label: t("nav.privacy") }, ...(tg ? [{ href: tg, label: t("footer.bot"), external: true }] : [])] },
  ];
  return (
    <footer className="overflow-hidden px-3 pb-3 sm:px-4 sm:pb-4">
      <div className="mx-auto max-w-[1440px] overflow-hidden rounded-[36px] bg-brand-800 pt-16 text-white">
      <div className="container-page grid gap-10 pb-6 sm:grid-cols-[1.4fr_repeat(3,1fr)]">
        <div>
          <Link href="/" className="[&_span]:!text-white">
            <Wordmark />
          </Link>
          <p className="mt-4 max-w-xs text-[14px] leading-relaxed text-white/70">{t("footer.about", { brand: BRAND })}</p>
        </div>
        {cols.map((c) => (
          <nav key={c.title} aria-label={c.title}>
            <p className="font-mono text-[11px] tracking-[0.08em] text-accent-400 uppercase">{c.title}</p>
            <ul className="mt-3 space-y-2.5">
              {c.links.map((l) => (
                <li key={l.href}>
                  {l.external ? (
                    <a href={l.href} target="_blank" rel="noopener noreferrer" className="text-[15px] text-white/85 hover:text-accent-400">{l.label}</a>
                  ) : (
                    <Link href={l.href} className="text-[15px] text-white/85 hover:text-accent-400">{l.label}</Link>
                  )}
                </li>
              ))}
            </ul>
          </nav>
        ))}
      </div>
      <p
        aria-hidden
        className="pointer-events-none mt-10 -mb-[0.16em] text-center font-display text-[24vw] leading-none font-bold tracking-[-0.01em] text-accent-400 select-none lg:text-[300px]"
      >
        {BRAND}
      </p>
      </div>
    </footer>
  );
}
