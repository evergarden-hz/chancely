import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { AchievementForm } from "@/components/AchievementForm";
import { AchievementItem } from "@/components/AchievementItem";
import { IconFile, IconPlus, IconStar } from "@/components/icons";
import { requireUser } from "@/lib/auth/guard";
import { formatDate } from "@/lib/format";
import { pageLocale, type SearchParams } from "@/lib/locale";
import { getById } from "@/lib/opportunities";
import { achievementsOf } from "@/lib/portfolio";
import { todayInTashkent } from "@/lib/schemas/common";
import { tr } from "@/lib/types";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "portfolio" });
  return { title: t("title"), robots: { index: false } };
}

const TYPE_OF: Record<string, "olympiad" | "contest" | "course" | "other"> = { olympiad: "olympiad", contest_grant: "contest", summer_program: "course", scholarship: "other" };

export default async function PortfolioPage({ params, searchParams }: { params: Promise<{ locale: string }>; searchParams: SearchParams }) {
  const locale = await pageLocale(params);
  const user = await requireUser(`/${locale}/portfolio`);
  const t = await getTranslations("portfolio");
  const sp = await searchParams;
  const items = await achievementsOf(user.id);
  const today = todayInTashkent();

  // "Add to portfolio" from the tracker: prefill from the opportunity.
  const fromId = typeof sp.from === "string" && /^[0-9a-f-]{36}$/.test(sp.from) ? sp.from : null;
  const from = fromId ? await getById(fromId) : null;
  const initial = from ? { title: tr(from.title, locale), type: TYPE_OF[from.type], level: from.level, opportunity_id: from.id } : undefined;

  const withProof = items.filter((a) => a.proof_file_path).length;
  const intl = items.filter((a) => a.level === "international").length;

  return (
    <div className="relative">
      <div aria-hidden className="pointer-events-none absolute inset-x-0 -top-[72px] bottom-0 overflow-hidden [mask-image:linear-gradient(to_bottom,black_50%,transparent)]">
        <div className="absolute -top-40 -left-40 size-[520px] rounded-full bg-accent-300/25 blur-[120px]" />
      </div>
      <div className="container-page relative py-8 sm:py-14">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="eyebrow">{t("title")}</p>
            <h1 className="display-2 mt-3">{t.rich("titleRich", { em: (c) => <em>{c}</em> })}</h1>
            <p className="mt-4 max-w-xl text-[16px] leading-relaxed text-muted">{t("lead")}</p>
          </div>
          {items.length > 0 && (
            <a href={`/api/portfolio/pdf?locale=${locale}`} className="btn-primary h-12 rounded-[14px] px-6">
              <IconFile className="size-[18px]" /> {t("pdf")}
            </a>
          )}
        </div>

        <div className="mt-10 grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_380px] lg:gap-10">
          <div className="min-w-0">
            {items.length > 0 && (
              <dl className="mb-6 grid grid-cols-3 gap-2">
                {([[items.length, t("statAll")], [withProof, t("statProof")], [intl, t("statIntl")]] as const).map(([n, l], i) => (
                  <div key={l} className="rounded-[20px] bg-surface px-4 py-4 shadow-[0_1px_2px_rgb(15_31_25/0.04),0_10px_30px_-20px_rgb(15_31_25/0.2)] sm:px-5">
                    <dd className={`text-[34px] leading-none font-extrabold tracking-[-0.05em] tabular-nums ${i === 0 ? "text-accent-500" : "text-brand-700 dark:text-brand-300"}`}>{n}</dd>
                    <dt className="mt-1 text-[13px] font-semibold text-muted">{l}</dt>
                  </div>
                ))}
              </dl>
            )}
            {items.length === 0 ? (
              <div className="surface grid place-items-center gap-3 p-10 text-center">
                <span className="grid size-16 place-items-center rounded-full bg-accent-100 text-accent-600"><IconStar className="size-8" /></span>
                <p className="max-w-sm text-[16px] text-muted">{t("emptyLong")}</p>
              </div>
            ) : (
              <ul className="space-y-3">
                {items.map((a) => <AchievementItem key={a.id} a={a} today={today} dateLabel={formatDate(a.date, locale)} />)}
              </ul>
            )}
          </div>

          <aside className="surface p-5 sm:p-6 lg:sticky lg:top-24">
            <h2 className="flex items-center gap-2 text-[20px] font-extrabold tracking-[-0.03em] text-ink">
              <span className="grid size-8 place-items-center rounded-full bg-brand-700 text-white"><IconPlus className="size-4" /></span>
              {t("add")}
            </h2>
            <div className="mt-5">
              <AchievementForm initial={initial} today={today} />
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
}
