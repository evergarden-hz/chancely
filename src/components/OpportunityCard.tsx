import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { countryName } from "@/lib/format";
import type { MatchResult } from "@/lib/matching";
import { tr, type Locale, type PublicOpportunity } from "@/lib/types";
import { DeadlineLine, MatchBadge, MatchReasons, TypeChip } from "./OpportunityBits";

export async function OpportunityCard({ o, locale, match }: { o: PublicOpportunity; locale: Locale; match?: MatchResult }) {
  const t = await getTranslations();
  const where = o.format === "online" ? t("opp.online") : countryName(o.country, locale) || t("catalog.online");
  return (
    <article className="card flex h-full flex-col gap-3 p-4 transition-shadow hover:shadow-md">
      <div className="flex flex-wrap items-center gap-1.5">
        <TypeChip type={o.type} />
        {o.cost_type === "free" && <span className="chip bg-emerald-50 text-emerald-700">{t("cost.free")}</span>}
        {o.funding === "full" && <span className="chip bg-emerald-50 text-emerald-700">{t("funding.full")}</span>}
        {o.verification_status !== "verified" && <span className="chip bg-amber-50 text-amber-800">{t("verification.needs_check")}</span>}
        {match && <span className="ml-auto"><MatchBadge match={match} /></span>}
      </div>
      <h3 className="text-base leading-snug font-semibold">
        <Link href={`/opportunities/${o.slug}`} className="hover:text-brand-700">
          {tr(o.title, locale)}
        </Link>
      </h3>
      <p className="line-clamp-3 text-sm text-slate-600">{tr(o.short_description, locale)}</p>
      <p className="text-xs text-slate-500">
        {o.organizer} · {where}
      </p>
      {match && <MatchReasons match={match} />}
      <div className="mt-auto border-t border-slate-100 pt-3">
        <DeadlineLine o={o} locale={locale} compact />
      </div>
    </article>
  );
}
