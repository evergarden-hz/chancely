import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { deadlineSummary } from "@/lib/deadline";
import { countryName } from "@/lib/format";
import type { MatchResult } from "@/lib/matching";
import type { T } from "@/lib/translator";
import { tr, type Locale, type PublicOpportunity } from "@/lib/types";
import { IconArrowRight } from "./icons";
import { MatchReasons } from "./OpportunityBits";
import { FlagBadge, MatchBadge } from "./ui/badges";
import { Ticket, TypeLabel } from "./ui/ticket";

export async function OpportunityCard({ o, locale, match }: { o: PublicOpportunity; locale: Locale; match?: MatchResult }) {
  const t = await getTranslations();
  const where = o.format === "online" ? t("opp.online") : countryName(o.country, locale) || t("catalog.online");
  const d = deadlineSummary(o, t as unknown as T, locale);
  return (
    <Ticket
      stub={d.stub}
      pageBg="bg-paper"
      edge="border-transparent"
      className="h-full border-transparent bg-surface shadow-[0_1px_2px_rgb(15_31_25/0.04),0_14px_36px_-20px_rgb(15_31_25/0.18)] transition-[box-shadow,transform] duration-300 ease-out hover:-translate-y-0.5 hover:shadow-[0_2px_4px_rgb(15_31_25/0.04),0_24px_48px_-20px_rgb(15_31_25/0.28)]"
    >
      <div className="flex items-start justify-between gap-2">
        <TypeLabel type={o.type} label={t(`type.${o.type}`)} />
        {match && <MatchBadge score={match.score} label={t("reason.match", { score: match.score })} />}
      </div>
      <h3 className="text-[17px] leading-snug font-bold tracking-[-0.015em] text-ink">
        <Link href={`/opportunities/${o.slug}`} className="after:absolute after:inset-0 group-hover:text-brand-700">
          {tr(o.title, locale)}
        </Link>
      </h3>
      <p className="truncate text-[13px] text-stone-500">{o.organizer} · {where}</p>
      <p className="line-clamp-2 text-sm leading-relaxed text-stone-600">{tr(o.short_description, locale)}</p>
      {match && <MatchReasons match={match} />}
      <div className="mt-auto flex flex-wrap items-center gap-1.5 pt-2">
        <span className="text-[13px] font-medium text-stone-700">{d.main}</span>
        {o.cost_type === "free" && <FlagBadge label={t("cost.free")} />}
        {o.funding === "full" && <FlagBadge label={t("funding.full")} />}
        {o.verification_status !== "verified" && <FlagBadge tone="warn" label={t("verification.needs_check")} />}
        <IconArrowRight className="ml-auto size-4 shrink-0 text-stone-300 transition-[color,transform] group-hover:translate-x-0.5 group-hover:text-brand-700" />
      </div>
    </Ticket>
  );
}
