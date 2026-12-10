import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";
import { toggleRemind, toggleSaved } from "@/app/actions/tracker";
import { Countdown } from "@/components/Countdown";
import { DeadlineLine, MatchBadge, MatchReasons, TypeChip } from "@/components/OpportunityBits";
import { OpportunityCard } from "@/components/OpportunityCard";
import { Link } from "@/i18n/navigation";
import { getCurrentUser } from "@/lib/auth/session";
import { countryName, formatDate, formatDateRange, formatMoney } from "@/lib/format";
import { pageLocale } from "@/lib/locale";
import { matchOpportunity } from "@/lib/matching";
import { getPublicBySlug, listPublic } from "@/lib/opportunities";
import { matchProfileOf } from "@/lib/profile";
import { alternates } from "@/lib/site";
import { savedFor } from "@/lib/tracker";
import { tr } from "@/lib/types";

type Params = Promise<{ locale: string; slug: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { locale, slug } = await params;
  const o = await getPublicBySlug(slug);
  if (!o) return {};
  const l = locale as "uz" | "ru" | "en";
  const title = tr(o.title, l);
  const description = tr(o.short_description, l);
  return {
    title,
    description,
    alternates: alternates(locale, `/opportunities/${slug}`),
    openGraph: { title, description, type: "article" },
    twitter: { card: "summary", title, description },
  };
}

export default async function OpportunityPage({ params }: { params: Params }) {
  const locale = await pageLocale(params);
  const { slug } = await params;
  const o = await getPublicBySlug(slug);
  if (!o) notFound();

  const t = await getTranslations();
  const user = await getCurrentUser();
  const profile = matchProfileOf(user);
  const match = profile ? matchOpportunity(o, profile) : null;
  const saved = user ? await savedFor(user.id, o.id) : null;
  const similar = (await listPublic({ type: o.type }))
    .filter((x) => x.id !== o.id && x.subjects.some((s) => o.subjects.includes(s)) && x.deadline_state !== "closed")
    .slice(0, 3);

  const who = [
    o.grade_min !== null && o.grade_max !== null
      ? o.grade_min === o.grade_max ? t("opp.gradeOne", { grade: o.grade_min }) : t("opp.grades", { min: o.grade_min, max: o.grade_max })
      : null,
    o.age_min !== null && o.age_max !== null
      ? t("opp.ages", { min: o.age_min, max: o.age_max })
      : o.age_max !== null ? t("opp.ageMax", { max: o.age_max }) : o.age_min !== null ? t("opp.ageMin", { min: o.age_min }) : null,
  ].filter(Boolean).join(" · ");

  const where = [o.format ? t(`format.${o.format}`) : null, o.city, o.country ? countryName(o.country, locale) : null].filter(Boolean).join(", ");
  const cost = o.cost_type === "free" ? t("cost.free") : o.cost_type === "paid" ? (o.fee_amount ? formatMoney(o.fee_amount, o.fee_currency ?? "USD", locale) : t("cost.paid")) : null;

  const facts: [string, string | null][] = [
    [t("opp.organizer"), o.organizer],
    [t("opp.who"), who || null],
    [t("opp.where"), where || null],
    [t("opp.dates"), o.event_start || o.event_end ? formatDateRange(o.event_start, o.event_end, locale) : null],
    [t("opp.cost"), cost],
    [t("opp.funding"), o.funding ? t(`funding.${o.funding}`) : null],
    [t("opp.howToApply"), t(`mode.${o.application_mode}`)],
    [t("opp.language"), [o.min_english_level && o.min_english_level !== "none" ? t("opp.minEnglish", { level: o.min_english_level.toUpperCase() }) : null, tr(o.language_requirements, locale) || null].filter(Boolean).join(". ") || null],
    [t("opp.subjects"), o.subjects.map((s) => t(`subject.${s}`)).join(", ") || null],
  ];

  const hiddenId = <input type="hidden" name="opportunity_id" value={o.id} />;

  return (
    <div className="container-page py-6 sm:py-8">
      <Link href="/catalog" className="text-sm font-medium text-brand-700 hover:underline">← {t("opp.backToCatalog")}</Link>

      <div className="mt-4 grid gap-6 lg:grid-cols-[1fr_340px]">
        <article>
          <div className="flex flex-wrap items-center gap-1.5">
            <TypeChip type={o.type} />
            <span className="chip bg-slate-100 text-slate-700">{t(`level.${o.level}`)}</span>
            {o.verification_status === "verified" ? (
              <span className="chip bg-emerald-50 text-emerald-700">✓ {t("verification.verified")}</span>
            ) : (
              <span className="chip bg-amber-50 text-amber-800">{t("verification.needs_check")}</span>
            )}
          </div>
          <h1 className="h1 mt-3">{tr(o.title, locale)}</h1>
          <p className="mt-2 text-lg text-slate-700">{tr(o.short_description, locale)}</p>

          {o.verification_status !== "verified" && (
            <p className="mt-4 rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-900">{t("verification.needsCheckHint")}</p>
          )}

          <dl className="card mt-6 divide-y divide-slate-100">
            {facts.filter(([, v]) => v).map(([k, v]) => (
              <div key={k} className="grid gap-1 px-4 py-3 sm:grid-cols-[180px_1fr]">
                <dt className="text-sm text-slate-500">{k}</dt>
                <dd className="text-sm font-medium">{v}</dd>
              </div>
            ))}
          </dl>

          <div className="prose-text mt-6">{tr(o.description, locale)}</div>

          {o.eligibility_notes && (
            <section className="mt-6">
              <h2 className="h2">{t("opp.eligibility")}</h2>
              <p className="prose-text mt-2">{tr(o.eligibility_notes, locale)}</p>
            </section>
          )}

          <section className="mt-6">
            <h2 className="h2">{t("opp.sources")}</h2>
            <ul className="mt-2 space-y-1 text-sm">
              {o.sources.map((s) => (
                <li key={s}><a href={s} target="_blank" rel="noopener noreferrer nofollow" className="break-all text-brand-700 hover:underline">{s}</a></li>
              ))}
            </ul>
            {o.last_verified_at && <p className="mt-3 text-xs text-slate-500">{t("verification.lastChecked", { date: formatDate(o.last_verified_at, locale) })}</p>}
            <p className="mt-1 text-xs"><Link href={`/suggest?about=${o.slug}`} className="text-slate-500 underline hover:text-slate-700">{t("opp.reportIssue")}</Link></p>
          </section>
        </article>

        <aside className="space-y-4 lg:sticky lg:top-20 lg:self-start">
          <div className="card space-y-4 p-5">
            <DeadlineLine o={o} locale={locale} />
            {tr(o.deadline_note, locale) && <p className="text-xs text-slate-500">{tr(o.deadline_note, locale)}</p>}
            {o.application_deadline && o.days_left !== null && o.days_left >= 0 && <Countdown deadline={o.application_deadline} />}

            <div className="grid gap-2">
              <a href={o.application_url ?? o.official_url} target="_blank" rel="noopener noreferrer" className="btn-primary">
                {o.application_url ? t("opp.apply") : t("opp.official")} ↗
              </a>
              {o.application_url && (
                <a href={o.official_url} target="_blank" rel="noopener noreferrer" className="btn-secondary">{t("opp.official")} ↗</a>
              )}
            </div>

            {user ? (
              <div className="grid grid-cols-2 gap-2">
                <form action={toggleSaved}>
                  {hiddenId}
                  <button className={`w-full ${saved ? "btn bg-brand-100 text-brand-800" : "btn-secondary"}`} aria-pressed={!!saved}>
                    {saved ? `★ ${t("opp.saved")}` : `☆ ${t("opp.save")}`}
                  </button>
                </form>
                <form action={toggleRemind}>
                  {hiddenId}
                  <button className={`w-full ${saved?.remind ? "btn bg-amber-100 text-amber-900" : "btn-secondary"}`} aria-pressed={!!saved?.remind}>
                    🔔 {saved?.remind ? t("opp.reminding") : t("opp.remind")}
                  </button>
                </form>
              </div>
            ) : (
              <Link href={`/login?next=${encodeURIComponent(`/${locale}/opportunities/${o.slug}`)}`} className="btn-secondary w-full text-center">
                {t("opp.loginToSave")}
              </Link>
            )}
          </div>

          {match && (
            <div className="card space-y-3 p-5">
              {match.eligible ? <MatchBadge match={match} /> : null}
              <MatchReasons match={match} />
            </div>
          )}
        </aside>
      </div>

      {similar.length > 0 && (
        <section className="mt-10">
          <h2 className="h2 mb-3">{t("opp.similar")}</h2>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {similar.map((x) => <OpportunityCard key={x.id} o={x} locale={locale} />)}
          </div>
        </section>
      )}
    </div>
  );
}
