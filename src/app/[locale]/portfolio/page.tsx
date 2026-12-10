import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { AchievementForm } from "@/components/AchievementForm";
import { AchievementItem } from "@/components/AchievementItem";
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

  return (
    <div className="container-page max-w-3xl py-6 sm:py-8">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="h1">{t("title")}</h1>
          <p className="mt-1 text-sm text-slate-600">{t("lead")}</p>
        </div>
        {items.length > 0 && (
          <a href={`/api/portfolio/pdf?locale=${locale}`} className="btn-secondary">⬇ {t("pdf")}</a>
        )}
      </div>

      <details className="card mt-6 p-4" open={!!initial || items.length === 0}>
        <summary className="cursor-pointer font-semibold">+ {t("add")}</summary>
        <div className="mt-4">
          <AchievementForm initial={initial} today={today} />
        </div>
      </details>

      {items.length === 0 ? (
        <p className="mt-6 text-center text-slate-500">{t("empty")}</p>
      ) : (
        <ul className="mt-6 space-y-3">
          {items.map((a) => <AchievementItem key={a.id} a={a} today={today} dateLabel={formatDate(a.date, locale)} />)}
        </ul>
      )}
    </div>
  );
}
