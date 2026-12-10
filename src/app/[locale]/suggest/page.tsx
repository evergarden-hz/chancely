import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { SuggestForm } from "@/components/SuggestForm";
import { pageLocale, type SearchParams } from "@/lib/locale";
import { getPublicBySlug } from "@/lib/opportunities";
import { alternates } from "@/lib/site";
import { tr } from "@/lib/types";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "suggest" });
  return { title: t("title"), alternates: alternates(locale, "/suggest") };
}

export default async function SuggestPage({ params, searchParams }: { params: Promise<{ locale: string }>; searchParams: SearchParams }) {
  const locale = await pageLocale(params);
  const t = await getTranslations("suggest");
  const sp = await searchParams;
  const about = typeof sp.about === "string" ? await getPublicBySlug(sp.about) : null;
  return (
    <div className="container-page max-w-xl py-6 sm:py-8">
      <h1 className="h1">{t("title")}</h1>
      <p className="mt-1 text-sm text-slate-600">{t("lead")}</p>
      <div className="card mt-6 p-5">
        <SuggestForm about={about ? tr(about.title, locale) : undefined} />
      </div>
    </div>
  );
}
