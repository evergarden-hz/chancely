import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { countryName } from "@/lib/format";
import type { MatchResult } from "@/lib/matching";
import { tr, type Locale, type PublicOpportunity } from "@/lib/types";
import { IconPin } from "./icons";
import { DeadlineLine, MatchBadge, MatchReasons, TypeChip } from "./OpportunityBits";
import { FlagBadge } from "./ui/badges";

export async function OpportunityCard({ o, locale, match }: { o: PublicOpportunity; locale: Locale; match?: MatchResult }) {
  const t = await getTranslations();
  const where = o.format === "online" ? t("opp.online") : countryName(o.country, locale) || t("catalog.online");
  return (
    <article className="card group relative flex h-full min-w-0 flex-col gap-3 p-5 transition-[border-color,box-shadow] hover:border-stone-300 hover:shadow-[0_6px_20px_-8px_rgb(28_31_28/0.18)]">
      <div className="flex flex-wrap items-center gap-1.5">
        <TypeChip type={o.type} />
        {o.cost_type === "free" && <FlagBadge label={t("cost.free")} />}
        {o.funding === "full" && <FlagBadge label={t("funding.full")} />}
        {o.verification_status !== "verified" && <FlagBadge tone="warn" label={t("verification.needs_check")} />}
        {match && <span className="ml-auto"><MatchBadge match={match} /></span>}
      </div>
      <h3 className="text-[17px] leading-snug font-semibold tracking-[-0.005em]">
        <Link href={`/opportunities/${o.slug}`} className="after:absolute after:inset-0 after:rounded-2xl group-hover:text-brand-700">
          {tr(o.title, locale)}
        </Link>
      </h3>
      <p className="line-clamp-3 text-sm leading-relaxed text-stone-600">{tr(o.short_description, locale)}</p>
      <p className="flex min-w-0 items-center gap-1.5 text-xs text-stone-500">
        <IconPin className="size-3.5 shrink-0" />
        <span className="truncate">{o.organizer} · {where}</span>
      </p>
      {match && <MatchReasons match={match} />}
      <div className="mt-auto border-t border-stone-100 pt-3">
        <DeadlineLine o={o} locale={locale} compact />
      </div>
    </article>
  );
}
