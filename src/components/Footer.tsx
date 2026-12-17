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
    <footer className="overflow-hidden bg-band pt-16">
      <div className="container-page grid gap-10 pb-6 sm:grid-cols-[1.4fr_repeat(3,1fr)]">
        <div>
          <Link href="/" className="text-ink">
            <Wordmark />
          </Link>
          <p className="mt-4 max-w-xs font-serif text-[16px] leading-relaxed text-muted">{t("footer.about", { brand: BRAND })}</p>
        </div>
        {cols.map((c) => (
          <nav key={c.title} aria-label={c.title}>
            <p className="font-serif text-[15px] text-muted italic">{c.title}</p>
            <ul className="mt-3 space-y-2.5">
              {c.links.map((l) => (
                <li key={l.href}>
                  {l.external ? (
                    <a href={l.href} target="_blank" rel="noopener noreferrer" className="font-serif text-[17px] text-ink underline decoration-edge-strong underline-offset-4 hover:decoration-ink">{l.label}</a>
                  ) : (
                    <Link href={l.href} className="font-serif text-[17px] text-ink underline decoration-edge-strong underline-offset-4 hover:decoration-ink">{l.label}</Link>
                  )}
                </li>
              ))}
            </ul>
          </nav>
        ))}
      </div>
      <p
        aria-hidden
        className="pointer-events-none mt-10 -mb-[0.22em] text-center font-serif text-[21vw] leading-none tracking-[-0.05em] text-ink/[0.07] select-none lg:text-[260px]"
      >
        Go<span className="italic">Chance</span>
      </p>
    </footer>
  );
}
