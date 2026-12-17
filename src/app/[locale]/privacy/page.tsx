import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { BRAND } from "@/lib/brand";
import { formatDate } from "@/lib/format";
import { pageLocale } from "@/lib/locale";
import { PRIVACY, PRIVACY_UPDATED } from "@/lib/privacy-content";
import { alternates } from "@/lib/site";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "privacy" });
  return { title: t("title"), alternates: alternates(locale, "/privacy") };
}

export default async function PrivacyPage({ params }: { params: Promise<{ locale: string }> }) {
  const locale = await pageLocale(params);
  const t = await getTranslations("privacy");
  const c = PRIVACY[locale];
  return (
    <div className="container-page py-8 sm:py-14">
      <p className="eyebrow">{t("eyebrow")}</p>
      <h1 className="display-2 mt-3">{t("title")}</h1>
      <p className="mt-3 text-[13px] font-semibold text-muted">{t("updated", { date: formatDate(PRIVACY_UPDATED, locale) })}</p>
      <div className="mt-10 grid items-start gap-6 lg:grid-cols-[260px_minmax(0,1fr)] lg:gap-10">
        <nav className="hidden lg:sticky lg:top-24 lg:block">
          <ol className="space-y-1">
            {c.sections.map((s, i) => (
              <li key={s.h}>
                <a href={`#s${i + 1}`} className="flex gap-2 rounded-[12px] px-3 py-2 text-[14px] font-semibold text-muted hover:bg-surface hover:text-ink">
                  <span className="text-accent-500 tabular-nums">{String(i + 1).padStart(2, "0")}</span> {s.h}
                </a>
              </li>
            ))}
          </ol>
        </nav>
        <article className="surface p-6 sm:p-10">
          <p className="text-[17px] leading-relaxed text-ink">{c.intro.replace("{brand}", BRAND)}</p>
          {c.sections.map((s, i) => (
            <section key={s.h} id={`s${i + 1}`} className="mt-10 scroll-mt-28">
              <h2 className="flex items-baseline gap-3 text-[22px] font-extrabold tracking-[-0.03em] text-ink">
                <span className="text-[14px] text-accent-500 tabular-nums">{String(i + 1).padStart(2, "0")}</span>
                {s.h}
              </h2>
              <ul className="mt-3 space-y-2 text-[15px] leading-relaxed text-stone-700">
                {s.p.map((p) => (
                  <li key={p} className="flex gap-3"><span className="mt-2.5 size-1.5 shrink-0 rounded-full bg-brand-500" />{p}</li>
                ))}
              </ul>
            </section>
          ))}
        </article>
      </div>
    </div>
  );
}
