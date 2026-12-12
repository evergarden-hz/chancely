import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";
import { toggleRemind, toggleSaved } from "@/app/actions/tracker";
import { Countdown } from "@/components/Countdown";
import { IconArrowRight, IconBell, IconBellOff, IconCheck, IconExternal, IconGlobe, IconStar, IconStarFilled } from "@/components/icons";
import { MatchBadge, MatchReasons } from "@/components/OpportunityBits";
import { TypeLabel } from "@/components/ui/ticket";
import { OpportunityCard } from "@/components/OpportunityCard";
import { Link } from "@/i18n/navigation";
import { getCurrentUser } from "@/lib/auth/session";
import { deadlineSummary } from "@/lib/deadline";
import { formatDate } from "@/lib/format";
import { pageLocale } from "@/lib/locale";
import { requirementLines } from "@/lib/prepare-view";
import { storiesFor } from "@/lib/stories";
import { StoryCard } from "@/components/StoryCard";
import { matchOpportunity } from "@/lib/matching";
import { opportunityFacts } from "@/lib/opportunity-facts";
import { getPublicBySlug, listPublic } from "@/lib/opportunities";
import type { T } from "@/lib/translator";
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
  const similar = (await listPublic({ type: [o.type] }))
    .filter((x) => x.id !== o.id && x.subjects.some((s) => o.subjects.includes(s)) && x.deadline_state !== "closed")
    .slice(0, 3);

  const stories = await storiesFor(o.id);
  const facts = opportunityFacts(o, t as unknown as T, locale);

  const hiddenId = <input type="hidden" name="opportunity_id" value={o.id} />;
  const d = deadlineSummary(o, t as unknown as T, locale);
  const stubTone = { urgent: "from-accent-400 to-accent-600", open: "from-brand-600 to-brand-800", muted: "from-stone-500 to-stone-700" }[d.stub.tone];
  const applyHref = o.application_url ?? o.official_url;

  return (
    <div className="relative">
      <div aria-hidden className="pointer-events-none absolute inset-x-0 -top-[72px] bottom-0 overflow-hidden [mask-image:linear-gradient(to_bottom,black_50%,transparent)]">
        <div className="absolute -top-40 -left-40 size-[520px] rounded-full bg-brand-200/40 blur-[120px]" />
      </div>
      <div className="container-page relative py-6 sm:py-10">
        <Link href="/catalog" className="inline-flex items-center gap-1.5 rounded-full bg-surface px-3.5 py-1.5 text-[13px] font-bold text-ink shadow-[0_1px_2px_rgb(15_31_25/0.06),0_0_0_1px_rgb(15_31_25/0.06)] hover:bg-brand-50">
          <IconArrowRight className="size-4 rotate-180" /> {t("opp.backToCatalog")}
        </Link>

        {/* ── boarding pass ── */}
        <div className="relative mt-5 grid overflow-hidden rounded-[32px] bg-surface shadow-[0_1px_2px_rgb(15_31_25/0.04),0_30px_60px_-30px_rgb(15_31_25/0.25)] lg:grid-cols-[minmax(0,1fr)_340px]">
          <div className="relative p-6 sm:p-10">
            <TypeLabel type={o.type} label={t(`type.${o.type}`)} />
            <h1 className="mt-4 text-[32px] leading-[1.05] font-extrabold tracking-[-0.04em] text-ink sm:text-[48px]">{tr(o.title, locale)}</h1>
            <p className="mt-4 max-w-2xl text-[17px] leading-relaxed text-muted">{tr(o.short_description, locale)}</p>
            <div className="mt-6 flex flex-wrap items-center gap-2">
              <span className="rounded-full bg-stone-100 px-3 py-1.5 text-[13px] font-bold text-stone-700">{t(`level.${o.level}`)}</span>
              {o.verification_status === "verified" ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-open-soft px-3 py-1.5 text-[13px] font-bold text-open">
                  <IconCheck className="size-3.5" /> {t("verification.verified")}
                </span>
              ) : (
                <span className="rounded-full bg-urgent-soft px-3 py-1.5 text-[13px] font-bold text-urgent">{t("verification.needs_check")}</span>
              )}
              {match?.eligible && <MatchBadge match={match} />}
            </div>
            {o.verification_status !== "verified" && (
              <p className="mt-5 rounded-[14px] bg-amber-50 px-4 py-3 text-sm text-amber-900">{t("verification.needsCheckHint")}</p>
            )}
          </div>

          {/* stub */}
          <div className={`relative flex flex-col justify-between gap-6 bg-gradient-to-br p-6 text-white sm:p-8 ${stubTone}`}>
            <span aria-hidden className="absolute inset-x-6 top-0 border-t-2 border-dashed border-white/30 lg:inset-x-auto lg:inset-y-6 lg:left-0 lg:border-t-0 lg:border-l-2" />
            <span aria-hidden className="absolute -top-4 -left-4 size-8 rounded-full bg-paper max-lg:hidden" />
            <span aria-hidden className="absolute -bottom-4 -left-4 size-8 rounded-full bg-paper max-lg:hidden" />
            <div>
              <p className="text-[11px] font-extrabold tracking-[0.14em] text-white/70 uppercase">{t("deadline.label")}</p>
              <p className="mt-2 flex items-end gap-3">
                <span className="text-[72px] leading-[0.85] font-extrabold tracking-[-0.06em] tabular-nums">{d.stub.value}</span>
                <span className="pb-1 text-[14px] leading-tight font-bold text-white/85">{d.stub.unit}</span>
              </p>
              <p className="mt-4 text-[15px] font-bold">{d.main}</p>
              {tr(o.deadline_note, locale) && <p className="mt-2 text-[12px] leading-snug text-white/70">{tr(o.deadline_note, locale)}</p>}
              {o.application_deadline && o.days_left !== null && o.days_left >= 0 && (
                <div className="mt-4 inline-flex rounded-[12px] bg-black/15 px-3 py-2 text-white">
                  <Countdown deadline={o.application_deadline} />
                </div>
              )}
            </div>
            <div className="grid gap-2">
              <a href={applyHref} target="_blank" rel="noopener noreferrer" className="btn h-12 rounded-[14px] bg-white text-[15px] text-brand-900 hover:bg-white/90">
                {o.application_url ? t("opp.apply") : t("opp.official")} <IconExternal className="size-4" />
              </a>
              {o.application_url && (
                <a href={o.official_url} target="_blank" rel="noopener noreferrer" className="btn h-11 rounded-[14px] bg-white/10 text-[14px] text-white ring-1 ring-white/25 hover:bg-white/20">
                  {t("opp.official")} <IconExternal className="size-4" />
                </a>
              )}
            </div>
          </div>
        </div>

        <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
          <article className="min-w-0 space-y-6">
            <dl className="grid gap-2 sm:grid-cols-2">
              {facts.map(([k, v], i) => (
                <div key={k} className={`rounded-[20px] bg-surface px-5 py-4 shadow-[0_1px_2px_rgb(15_31_25/0.04),0_10px_30px_-20px_rgb(15_31_25/0.2)] ${i === 0 || v.length > 60 ? "sm:col-span-2" : ""}`}>
                  <dt className="text-[12px] font-bold tracking-[0.06em] text-muted uppercase">{k}</dt>
                  <dd className="mt-1 text-[15px] font-semibold text-ink">{v}</dd>
                </div>
              ))}
            </dl>

            <section className="surface p-6 sm:p-8">
              <p className="eyebrow">{t("opp.about")}</p>
              <div className="prose-text mt-3 text-[16px]">{tr(o.description, locale)}</div>
              {o.eligibility_notes && (
                <>
                  <h2 className="mt-8 text-[22px] font-extrabold tracking-[-0.03em] text-ink">{t("opp.eligibility")}</h2>
                  <p className="prose-text mt-2 text-[16px]">{tr(o.eligibility_notes, locale)}</p>
                </>
              )}
            </section>

            {o.requirements && (
              <section className="surface p-6 sm:p-8">
                <h2 className="text-[22px] font-extrabold tracking-[-0.03em] text-ink">{t("prepare.publicTitle")}</h2>
                <ul className="mt-3 space-y-2">
                  {requirementLines(o.requirements, locale).map((line, i) => (
                    <li key={i} className="flex gap-2.5 text-[15px] text-ink">
                      <IconCheck className="mt-1 size-4 shrink-0 text-brand-600 dark:text-brand-300" />
                      <span>{line}</span>
                    </li>
                  ))}
                </ul>
                {o.requirements.notes && <p className="prose-text mt-4 text-[14px]">{tr(o.requirements.notes, locale)}</p>}
                {o.requirements_verified_at && (
                  <p className="mt-4 text-[13px] text-muted">{t("prepare.checked", { date: formatDate(o.requirements_verified_at, locale) })}</p>
                )}
              </section>
            )}

            <section className="surface p-6 sm:p-8">
              <h2 className="text-[22px] font-extrabold tracking-[-0.03em] text-ink">{t("opp.sources")}</h2>
              <ul className="mt-3 space-y-2">
                {o.sources.map((s) => (
                  <li key={s}>
                    <a href={s} target="_blank" rel="noopener noreferrer nofollow" className="flex items-center gap-2 rounded-[12px] bg-stone-50 px-3 py-2.5 text-[14px] font-semibold text-brand-700 dark:text-brand-300 hover:bg-brand-50">
                      <IconGlobe className="size-4 shrink-0" />
                      <span className="min-w-0 truncate">{s.replace(/^https?:\/\//, "")}</span>
                      <IconExternal className="ml-auto size-4 shrink-0 opacity-60" />
                    </a>
                  </li>
                ))}
              </ul>
              <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-[13px] text-muted">
                {o.last_verified_at && <span>{t("verification.lastChecked", { date: formatDate(o.last_verified_at, locale) })}</span>}
                <Link href={`/suggest?about=${o.slug}`} className="font-semibold underline decoration-stone-300 underline-offset-4 hover:text-ink">{t("opp.reportIssue")}</Link>
              </div>
            </section>

            <section className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-[22px] font-extrabold tracking-[-0.03em] text-ink">{t("stories.onOpp")}</h2>
                <Link href={`/teams?o=${o.slug}`} className="text-[14px] font-bold text-brand-700 hover:underline dark:text-brand-300">{t("teams.onOpp")}</Link>
                <Link href={user ? `/stories/new?o=${o.slug}` : `/login?next=/${locale}/stories/new?o=${o.slug}`} className="text-[14px] font-bold text-brand-700 hover:underline dark:text-brand-300">{t("stories.share")}</Link>
              </div>
              {stories.length === 0 ? <p className="text-[14px] text-muted">{t("stories.empty")}</p> : stories.map((s) => <StoryCard key={s.id} s={s} back={user ? `/${locale}/opportunities/${o.slug}` : null} />)}
            </section>
          </article>

          <aside className="space-y-4 lg:sticky lg:top-24 lg:self-start">
            <Link href={`/opportunities/${o.slug}/prepare`} className="surface flex items-center gap-3 p-5 transition-shadow hover:shadow-[0_0_0_2px_var(--color-brand-500)]">
              <span className="grid size-11 shrink-0 place-items-center rounded-[14px] bg-brand-50 text-brand-700 dark:text-brand-300"><IconCheck className="size-5" /></span>
              <span className="min-w-0 flex-1">
                <span className="block text-[16px] font-extrabold tracking-[-0.02em] text-ink">{t("prepare.button")}</span>
                <span className="block text-[13px] text-muted">{t("prepare.buttonHint")}</span>
              </span>
              <IconArrowRight className="size-4 shrink-0 text-muted" />
            </Link>
            <div className="surface p-5">
              {user ? (
                <div className="grid gap-2">
                  <form action={toggleSaved}>
                    {hiddenId}
                    <button className={`btn h-12 w-full rounded-[14px] ${saved ? "bg-brand-700 text-white hover:bg-brand-800" : "bg-stone-100 text-ink hover:bg-stone-200"}`} aria-pressed={!!saved}>
                      {saved ? <IconStarFilled className="size-[18px] text-accent-300" /> : <IconStar className="size-[18px]" />}
                      {saved ? t("opp.saved") : t("opp.save")}
                    </button>
                  </form>
                  <form action={toggleRemind}>
                    {hiddenId}
                    <button className={`btn h-12 w-full rounded-[14px] ${saved?.remind ? "bg-accent-100 text-accent-600 hover:bg-accent-300/40" : "bg-stone-100 text-ink hover:bg-stone-200"}`} aria-pressed={!!saved?.remind}>
                      {saved?.remind ? <IconBell className="size-[18px]" /> : <IconBellOff className="size-[18px]" />}
                      {saved?.remind ? t("opp.reminding") : t("opp.remind")}
                    </button>
                  </form>
                  <p className="mt-1 text-[12px] leading-snug text-muted">{t("opp.remindHint")}</p>
                </div>
              ) : (
                <div>
                  <p className="text-[15px] font-semibold text-ink">{t("opp.loginToSave")}</p>
                  <Link href={`/login?next=${encodeURIComponent(`/${locale}/opportunities/${o.slug}`)}`} className="btn-primary mt-4 h-12 w-full rounded-[14px]">
                    {t("nav.login")} <IconArrowRight className="size-4" />
                  </Link>
                </div>
              )}
            </div>

            {match && match.reasons.length > 0 && (
              <div className="rounded-[24px] bg-[#13241d] p-5 text-white">
                <p className="text-[11px] font-extrabold tracking-[0.14em] text-white/60 uppercase">{t("opp.whyYou")}</p>
                {match.eligible && <p className="mt-1 text-[40px] leading-none font-extrabold tracking-[-0.05em] text-[#bfe3cf] tabular-nums">{match.score}%</p>}
                <div className="mt-3 [&_li]:text-white/85 [&_ul]:gap-y-2 [&_ul]:text-[13px]">
                  <MatchReasons match={match} />
                </div>
              </div>
            )}
          </aside>
        </div>

        {similar.length > 0 && (
          <section className="mt-16">
            <p className="eyebrow">{t("opp.similarEyebrow")}</p>
            <h2 className="display-2 mt-2">{t.rich("opp.similarTitle", { em: (c) => <em>{c}</em> })}</h2>
            <div className="mt-6 grid gap-3 lg:grid-cols-2 xl:grid-cols-3">
              {similar.map((x) => <OpportunityCard key={x.id} o={x} locale={locale} />)}
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
