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
    <article className="container-page max-w-3xl py-6 sm:py-8">
      <h1 className="h1">{t("title")}</h1>
      <p className="mt-1 text-xs text-stone-500">{formatDate(PRIVACY_UPDATED, locale)}</p>
      <p className="mt-4 text-stone-700">{c.intro.replace("{brand}", BRAND)}</p>
      {c.sections.map((s) => (
        <section key={s.h} className="mt-6">
          <h2 className="h2">{s.h}</h2>
          <ul className="mt-2 list-disc space-y-1.5 pl-5 text-stone-700">
            {s.p.map((p) => <li key={p}>{p}</li>)}
          </ul>
        </section>
      ))}
    </article>
  );
}
