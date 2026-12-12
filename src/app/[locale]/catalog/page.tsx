import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import {
  ActiveChips,
  CatalogNav,
  FilterPanel,
  FilterSheet,
  Results,
  SearchBox,
  SortSwitch,
  type ControlLabels,
  type FilterGroup,
  TypeSwitches,
} from "@/components/catalog/CatalogControls";
import { IconChevronRight } from "@/components/icons";
import { OpportunityCard } from "@/components/OpportunityCard";
import { Link } from "@/i18n/navigation";
import { getCurrentUser } from "@/lib/auth/session";
import { filtersToParams, GRADES, type CatalogFilters } from "@/lib/catalog-filters";
import { OPPORTUNITY_FORMATS, OPPORTUNITY_TYPES, SUBJECTS } from "@/lib/constants";
import { countryName } from "@/lib/format";
import { pageLocale, type SearchParams } from "@/lib/locale";
import { matchOpportunity, rankOpportunities } from "@/lib/matching";
import { listPublic, parseFilters, publicCountries } from "@/lib/opportunities";
import { matchProfileOf } from "@/lib/profile";
import { alternates } from "@/lib/site";

const PAGE_SIZE = 24;

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "catalog" });
  return { title: t("title"), alternates: alternates(locale, "/catalog") };
}

function href(f: CatalogFilters, page: number): string {
  const p = filtersToParams(f);
  if (page > 1) p.set("page", String(page));
  const s = p.toString();
  return `/catalog${s ? `?${s}` : ""}`;
}

/** 1 … 4 5 6 … 12 */
function pageWindow(page: number, pages: number): (number | "…")[] {
  const keep = new Set([1, pages, page - 1, page, page + 1].filter((n) => n >= 1 && n <= pages));
  const out: (number | "…")[] = [];
  let prev = 0;
  for (const n of [...keep].sort((a, b) => a - b)) {
    if (n - prev > 1) out.push("…");
    out.push(n);
    prev = n;
  }
  return out;
}

export default async function Catalog({ params, searchParams }: { params: Promise<{ locale: string }>; searchParams: SearchParams }) {
  const locale = await pageLocale(params);
  const sp = await searchParams;
  const t = await getTranslations();
  const f = parseFilters(sp);
  const user = await getCurrentUser();
  const profile = matchProfileOf(user);
  const [rows, countries] = await Promise.all([listPublic(f), publicCountries()]);

  const sortByMatch = f.sort === "match" && profile;
  const items = sortByMatch
    ? rankOpportunities(rows, profile)
    : rows.map((o) => ({ ...o, match: profile ? matchOpportunity(o, profile) : undefined }));

  const pages = Math.max(1, Math.ceil(items.length / PAGE_SIZE));
  const page = Math.min(pages, Math.max(1, Number(Array.isArray(sp.page) ? sp.page[0] : sp.page) || 1));
  const shown = items.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const byName = (a: [string, string], b: [string, string]) => a[1].localeCompare(b[1], locale);
  const typeOptions = OPPORTUNITY_TYPES.map((v) => [v, t(`typePlural.${v}`)] as [string, string]);
  const groups: FilterGroup[] = [
    { key: "deadline", title: t("catalog.deadline"), options: [["month", t("catalog.deadlineMonth")], ["3months", t("catalog.deadline3")]] },
    { key: "budget", title: t("catalog.budget"), options: [["free", t("catalog.budgetFree")], ["full", t("catalog.budgetFull")]] },
    { key: "grade", title: t("catalog.grade"), options: GRADES.map((g) => [String(g), t("catalog.gradeN", { grade: g })]) },
    { key: "subject", title: t("catalog.subject"), options: SUBJECTS.map((v) => [v, t(`subject.${v}`)] as [string, string]).sort(byName), fold: 10 },
    { key: "format", title: t("catalog.format"), options: OPPORTUNITY_FORMATS.map((v) => [v, t(`format.${v}`)]) },
    { key: "country", title: t("catalog.country"), options: countries.map((c) => [c, countryName(c, locale)] as [string, string]).sort(byName), fold: 10 },
  ];
  const labelOf: Record<string, string> = {};
  for (const [v, l] of typeOptions) labelOf[`type:${v}`] = l;
  for (const g of groups) for (const [v, l] of g.options) labelOf[`${g.key}:${v}`] = l;

  const labels: ControlLabels = {
    search: t("catalog.search"),
    filters: t("catalog.filters"),
    clearAll: t("catalog.clearAll"),
    close: t("catalog.closeFilters"),
    show: t("catalog.apply"),
    remove: t("catalog.removeFilter"),
    sortDeadline: t("catalog.sortDeadline"),
    sortMatch: t("catalog.sortMatch"),
    sortMatchHint: t("catalog.sortMatchLogin"),
  };

  return (
    <CatalogNav filters={f}>
      <section className="relative">
        <div aria-hidden className="pointer-events-none absolute inset-x-0 -top-[72px] bottom-0 overflow-hidden [mask-image:linear-gradient(to_bottom,black_50%,transparent)]">
          <div className="absolute -top-48 -left-32 size-[480px] rounded-full bg-brand-200/40 blur-[110px]" />
          <div className="absolute -top-20 right-0 size-[380px] rounded-full bg-accent-300/25 blur-[110px]" />
        </div>
        <div className="container-page relative pt-8 pb-6 sm:pt-14">
          <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-3">
            <div>
              <p className="eyebrow">{t("catalog.eyebrow")}</p>
              <h1 className="display-2 mt-3">{t.rich("catalog.titleRich", { em: (c) => <em>{c}</em> })}</h1>
              <p className="mt-4 hidden max-w-xl text-[16px] leading-relaxed text-muted sm:block">{t("catalog.lead")}</p>
            </div>
            <p className="rounded-full bg-surface px-4 py-2 text-[14px] font-bold text-ink tabular-nums shadow-[0_1px_2px_rgb(15_31_25/0.06),0_0_0_1px_rgb(15_31_25/0.06)]" aria-live="polite">
              {t("catalog.found", { count: items.length })}
            </p>
          </div>
          <div className="mt-6 space-y-3 sm:mt-8">
            <SearchBox label={labels.search} />
            <TypeSwitches options={typeOptions} />
          </div>
        </div>
      </section>

      <div className="container-page grid gap-8 pt-6 pb-16 lg:grid-cols-[260px_minmax(0,1fr)]">
        <aside className="hidden lg:block">
          <div className="surface sticky top-24 max-h-[calc(100dvh-7.5rem)] overflow-y-auto p-5 [scrollbar-width:thin]">
            <FilterPanel groups={groups} />
          </div>
        </aside>

        <div className="min-w-0">
          <div className="mb-4 flex items-center gap-2">
            <FilterSheet groups={groups} labels={labels} total={t("catalog.show", { count: items.length })} />
            <div className="ml-auto">
              <SortSwitch labels={labels} canMatch={!!profile} />
            </div>
          </div>
          <div className="mb-5">
            <ActiveChips labelOf={labelOf} labels={labels} />
          </div>

          <Results>
            {shown.length === 0 ? (
              <div className="surface px-6 py-16 text-center">
                <p className="text-2xl font-extrabold tracking-[-0.02em]">{t("catalog.empty")}</p>
              </div>
            ) : (
              <div className="grid gap-3 xl:grid-cols-2">
                {shown.map((o) => <OpportunityCard key={o.id} o={o} locale={locale} match={o.match} />)}
              </div>
            )}

            {pages > 1 && (
              <nav className="mt-10 flex items-center justify-center gap-1" aria-label="pagination">
                {page > 1 && (
                  <Link href={href(f, page - 1)} className="btn h-10 rounded-full px-4 text-stone-700 hover:bg-stone-200/60">{t("catalog.prev")}</Link>
                )}
                {pageWindow(page, pages).map((n, i) =>
                  n === "…" ? (
                    <span key={`gap${i}`} className="px-1 text-stone-400">…</span>
                  ) : (
                    <Link
                      key={n}
                      href={href(f, n)}
                      aria-current={n === page ? "page" : undefined}
                      className={`grid size-10 place-items-center rounded-full text-sm font-semibold tabular-nums ${n === page ? "bg-brand-700 text-white" : "text-stone-700 hover:bg-stone-200/60"}`}
                    >
                      {n}
                    </Link>
                  ),
                )}
                {page < pages && (
                  <Link href={href(f, page + 1)} className="btn h-10 rounded-full px-4 text-stone-700 hover:bg-stone-200/60">
                    {t("catalog.next")} <IconChevronRight className="size-4" />
                  </Link>
                )}
              </nav>
            )}
          </Results>
        </div>
      </div>
    </CatalogNav>
  );
}
