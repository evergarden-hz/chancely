import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { OpportunityCard } from "@/components/OpportunityCard";
import { Link } from "@/i18n/navigation";
import { getCurrentUser } from "@/lib/auth/session";
import { OPPORTUNITY_FORMATS, OPPORTUNITY_TYPES, SUBJECTS } from "@/lib/constants";
import { countryName } from "@/lib/format";
import { pageLocale, type SearchParams } from "@/lib/locale";
import { matchOpportunity, rankOpportunities } from "@/lib/matching";
import { listPublic, parseFilters, publicCountries, type CatalogFilters } from "@/lib/opportunities";
import { matchProfileOf } from "@/lib/profile";
import { alternates } from "@/lib/site";

const PAGE_SIZE = 24;

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "catalog" });
  return { title: t("title"), alternates: alternates(locale, "/catalog") };
}

function qs(f: CatalogFilters, page?: number): string {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(f)) if (v !== undefined && v !== "") p.set(k, String(v));
  if (page && page > 1) p.set("page", String(page));
  const s = p.toString();
  return s ? `?${s}` : "";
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

  const select = (name: keyof CatalogFilters, label: string, options: [string, string][]) => (
    <label className="block">
      <span className="label">{label}</span>
      <select name={name} defaultValue={(f[name] as string | number | undefined)?.toString() ?? ""} className="input">
        <option value="">{t("catalog.all")}</option>
        {options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
      </select>
    </label>
  );

  const sortedCountries = countries
    .map((c) => [c, countryName(c, locale)] as [string, string])
    .sort((a, b) => a[1].localeCompare(b[1], locale));

  return (
    <div className="container-page py-6 sm:py-8">
      <h1 className="h1">{t("catalog.title")}</h1>

      <form method="get" className="mt-4" role="search">
        <div className="flex gap-2">
          <label className="flex-1">
            <span className="sr-only">{t("catalog.search")}</span>
            <input type="search" name="q" defaultValue={f.q ?? ""} placeholder={t("catalog.search")} className="input min-h-11" maxLength={100} />
          </label>
          <button className="btn-primary min-h-11">{t("catalog.apply")}</button>
        </div>
        <details className="card mt-3 p-4" open={Object.keys(f).some((k) => k !== "q" && k !== "sort")}>
          <summary className="cursor-pointer text-sm font-semibold">{t("catalog.filters")}</summary>
          <div className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-4">
            {select("type", t("catalog.type"), OPPORTUNITY_TYPES.map((v) => [v, t(`type.${v}`)]))}
            {select("subject", t("catalog.subject"), SUBJECTS.map((v) => [v, t(`subject.${v}`)] as [string, string]).sort((a, b) => a[1].localeCompare(b[1], locale)))}
            {select("grade", t("catalog.grade"), [8, 9, 10, 11, 12].map((g) => [String(g), t("catalog.gradeN", { grade: g })]))}
            {select("country", t("catalog.country"), sortedCountries)}
            {select("format", t("catalog.format"), OPPORTUNITY_FORMATS.map((v) => [v, t(`format.${v}`)]))}
            {select("budget", t("catalog.budget"), [["free", t("catalog.budgetFree")], ["full", t("catalog.budgetFull")]])}
            {select("deadline", t("catalog.deadline"), [["month", t("catalog.deadlineMonth")], ["3months", t("catalog.deadline3")]])}
            <label className="block">
              <span className="label">{t("catalog.sort")}</span>
              <select name="sort" defaultValue={f.sort ?? "deadline"} className="input">
                <option value="deadline">{t("catalog.sortDeadline")}</option>
                <option value="match" disabled={!profile}>{t("catalog.sortMatch")}</option>
              </select>
            </label>
          </div>
          {!profile && <p className="mt-3 text-xs text-slate-500">{t("catalog.sortMatchLogin")}</p>}
          <div className="mt-4 flex gap-2">
            <button className="btn-primary">{t("catalog.apply")}</button>
            <Link href="/catalog" className="btn-secondary">{t("catalog.reset")}</Link>
          </div>
        </details>
      </form>

      <p className="mt-5 mb-3 text-sm text-slate-600" aria-live="polite">{t("catalog.results", { count: items.length })}</p>
      {shown.length === 0 ? (
        <p className="card p-8 text-center text-slate-600">{t("catalog.empty")}</p>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {shown.map((o) => <OpportunityCard key={o.id} o={o} locale={locale} match={o.match} />)}
        </div>
      )}

      {pages > 1 && (
        <nav className="mt-8 flex flex-wrap justify-center gap-2" aria-label="pagination">
          {Array.from({ length: pages }, (_, i) => i + 1).map((n) => (
            <Link
              key={n}
              href={`/catalog${qs(f, n)}`}
              aria-current={n === page ? "page" : undefined}
              className={`btn min-w-10 ${n === page ? "bg-brand-600 text-white" : "border border-slate-300 bg-white"}`}
            >
              {n}
            </Link>
          ))}
        </nav>
      )}
    </div>
  );
}
