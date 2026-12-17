import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { IconArrowRight, IconCompass } from "@/components/icons";
import { Link } from "@/i18n/navigation";
import { getCurrentUser } from "@/lib/auth/session";
import { pageLocale } from "@/lib/locale";
import { trajectoryList } from "@/lib/trajectories-view";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "trajectories" });
  return { title: t("title"), description: t("lead") };
}

export default async function TrajectoriesPage({ params }: { params: Promise<{ locale: string }> }) {
  const locale = await pageLocale(params);
  const user = await getCurrentUser();
  const t = await getTranslations("trajectories");
  const list = await trajectoryList(locale, user?.id ?? null);
  return (
    <div className="container-page py-8 sm:py-14">
      <p className="eyebrow">{t("eyebrow")}</p>
      <h1 className="display-2 mt-3">{t.rich("titleRich", { em: (c) => <em>{c}</em> })}</h1>
      <p className="mt-4 max-w-xl text-[16px] leading-relaxed text-muted">{t("lead")}</p>
      <ul className="mt-8 grid gap-4 sm:grid-cols-2">
        {list.map((x) => (
          <li key={x.slug}>
            <Link href={`/trajectories/${x.slug}`} className="surface group flex h-full gap-4 p-5 transition-transform hover:-translate-y-0.5">
              <span className="grid size-11 shrink-0 place-items-center rounded-[14px] bg-brand-50 text-brand-700 dark:text-brand-300"><IconCompass className="size-6" /></span>
              <span className="min-w-0 flex-1">
                <span className="block text-[17px] leading-snug font-extrabold text-ink">{x.title}</span>
                <span className="mt-1 block text-[14px] leading-snug text-muted">{x.summary}</span>
                <span className="mt-2 flex flex-wrap items-center gap-2 text-[12px] font-bold text-stone-500">
                  {t("steps", { n: x.steps })}
                  {x.enrolled && <span className="rounded-full bg-open-soft px-2 py-0.5 text-open">{t("mine")}</span>}
                </span>
              </span>
              <IconArrowRight className="mt-1 size-5 shrink-0 text-stone-400 transition-transform group-hover:translate-x-0.5" />
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
