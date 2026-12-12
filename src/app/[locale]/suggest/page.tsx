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
    <div className="relative">
      <div aria-hidden className="pointer-events-none absolute inset-x-0 -top-[72px] bottom-0 overflow-hidden [mask-image:linear-gradient(to_bottom,black_50%,transparent)]">
        <div className="absolute -top-40 -right-40 size-[520px] rounded-full bg-accent-300/25 blur-[120px]" />
      </div>
      <div className="container-page relative py-8 sm:py-14">
        <p className="eyebrow">{t("eyebrow")}</p>
        <h1 className="display-2 mt-3 max-w-3xl">{t.rich("titleRich", { em: (c) => <em>{c}</em> })}</h1>
        <p className="mt-4 max-w-xl text-[16px] leading-relaxed text-muted">{t("lead")}</p>
        <div className="mt-10 grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_360px] lg:gap-10">
          <div className="surface p-5 sm:p-8">
            <SuggestForm about={about ? tr(about.title, locale) : undefined} />
          </div>
          <ol className="space-y-3">
            {[1, 2, 3].map((n) => (
              <li key={n} className="flex gap-4 rounded-[20px] bg-surface p-4 shadow-[0_1px_2px_rgb(15_31_25/0.04),0_10px_30px_-20px_rgb(15_31_25/0.2)]">
                <span className={`grid size-10 shrink-0 place-items-center rounded-full text-[15px] font-extrabold ${n === 3 ? "bg-accent-500 text-white" : "bg-brand-700 text-white"}`}>{n}</span>
                <span>
                  <span className="block text-[15px] font-extrabold text-ink">{t(`step${n}t`)}</span>
                  <span className="mt-0.5 block text-[13px] leading-snug text-muted">{t(`step${n}d`)}</span>
                </span>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </div>
  );
}
