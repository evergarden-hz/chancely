import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import type { ReactNode } from "react";
import { IconArrowRight } from "@/components/icons";
import { OpportunityCard } from "@/components/OpportunityCard";
import { Link } from "@/i18n/navigation";
import { getCurrentUser } from "@/lib/auth/session";
import { isPro } from "@/lib/pro";
import { ProPromo } from "@/components/ProPromo";
import { OPPORTUNITY_TYPES } from "@/lib/constants";
import { countryName, INTL_LOCALE } from "@/lib/format";
import { pageLocale, type SearchParams } from "@/lib/locale";
import { rankOpportunities } from "@/lib/matching";
import { countsByType, listPublic, upcomingDeadlines } from "@/lib/opportunities";
import { matchProfileOf } from "@/lib/profile";
import { alternates, telegramBotLink } from "@/lib/site";
import type { T } from "@/lib/translator";
import { tr, type Locale, type OpportunityType, type PublicOpportunity } from "@/lib/types";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  return { alternates: alternates(locale, "/") };
}

const em = { em: (c: ReactNode) => <em>{c}</em> };

function topCountries(list: PublicOpportunity[], locale: Locale, n: number): string[] {
  const count = new Map<string, number>();
  for (const o of list) if (o.country) count.set(o.country, (count.get(o.country) ?? 0) + 1);
  return [...count.entries()].sort((a, b) => b[1] - a[1]).slice(0, n).map(([c]) => countryName(c, locale));
}

export default async function Home({ params, searchParams }: { params: Promise<{ locale: string }>; searchParams: SearchParams }) {
  const locale = await pageLocale(params);
  const sp = await searchParams;
  const t = await getTranslations();
  const tt = t as unknown as T;
  const user = await getCurrentUser();
  const profile = matchProfileOf(user);
  const [counts, upcoming, all] = await Promise.all([countsByType(), upcomingDeadlines(6), listPublic({})]);
  const picked = profile ? rankOpportunities(all, profile).slice(0, 4) : [];
  const tg = telegramBotLink();
  const total = OPPORTUNITY_TYPES.reduce((n, type) => n + (counts[type] ?? 0), 0);
  const countries = new Set(all.map((o) => o.country).filter(Boolean)).size;
  const free = all.filter((o) => o.cost_type === "free").length;
  const closingSoon = all.filter((o) => o.days_left != null && o.days_left >= 0 && o.days_left <= 30).length;
  const of = (type: OpportunityType) => all.filter((o) => o.type === type);

  return (
    <>
      {sp.forbidden && (
        <div className="container-page mt-4">
          <p className="bg-amber-50 px-4 py-3 text-sm text-amber-900">{t("errors.forbidden")}</p>
        </div>
      )}

      {/* ───────────── Hero ───────────── */}
      <section className="container-page pt-12 pb-14 sm:pt-20 lg:pt-24">
        <div data-enter>
          <p className="eyebrow">
            <span className="mark not-italic">{t("home.badgeNew")}</span> {t("home.badge", { count: total })}
          </p>
          <h1 className="display-1 mt-6 max-w-[15ch]">{t.rich("home.title", em)}</h1>
        </div>
        <div className="mt-12 grid gap-12 lg:mt-16 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] lg:gap-16">
          <div>
            <p className="lead max-w-xl">{t("home.lead")}</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/catalog" className="btn-primary h-13 px-6 text-[15px]">
                {t("home.browse")} <IconArrowRight className="size-[18px]" />
              </Link>
              {tg && (
                <a href={tg} className="btn-secondary h-13 px-6 text-[15px]" target="_blank" rel="noopener noreferrer">
                  <TelegramIcon /> {t("nav.openTelegram")}
                </a>
              )}
            </div>
          </div>
          <DeadlineIndex t={tt} locale={locale} list={upcoming.slice(0, 5)} />
        </div>
      </section>

      <StatsBand
        items={[
          [total, t("home.statTotal")],
          [countries, t("home.statCountries")],
          [free, t("home.statFree")],
          [closingSoon, t("home.statSoon")],
        ]}
      />

      {!isPro(user) && <ProPromo url={telegramBotLink("pro")} />}

      {/* ───────────── Categories ───────────── */}
      <section className="band mt-20 py-20 sm:mt-28 sm:py-28">
        <div className="container-page">
          <p className="eyebrow">{t("home.categoriesEyebrow")}</p>
          <h2 className="display-2 mt-3 max-w-3xl">{t.rich("home.categoriesTitle", em)}</h2>
          <div className="mt-14 grid gap-x-12 gap-y-14 md:grid-cols-2">
            <Category type="olympiad" count={counts.olympiad} t={tt}>
              <ul className="space-y-1.5">
                {of("olympiad").slice(0, 3).map((o) => (
                  <li key={o.id} className="truncate">{tr(o.title, locale)}</li>
                ))}
              </ul>
            </Category>
            <Category type="contest_grant" count={counts.contest_grant} t={tt}>
              <ul className="space-y-1.5">
                {of("contest_grant").slice(0, 3).map((o) => (
                  <li key={o.id} className="truncate">{tr(o.title, locale)}</li>
                ))}
              </ul>
            </Category>
            <Category type="summer_program" count={counts.summer_program} t={tt}>
              <p>{topCountries(of("summer_program"), locale, 5).join(" · ")}</p>
            </Category>
            <Category type="scholarship" count={counts.scholarship} t={tt}>
              <p>{topCountries(of("scholarship"), locale, 6).join(" · ")}</p>
            </Category>
          </div>
        </div>
      </section>

      {user && !profile && (
        <section className="container-page mt-16">
          <div className="flex flex-col gap-4 border-y border-edge-strong py-6 sm:flex-row sm:items-center sm:justify-between">
            <p className="max-w-xl font-serif text-[19px] text-ink">{t("home.fillProfile")}</p>
            <Link href="/profile" className="btn-primary shrink-0 px-5">{t("home.toProfile")}</Link>
          </div>
        </section>
      )}

      {picked.length > 0 && (
        <section className="container-page mt-24">
          <SectionHead eyebrow={t("home.forYou")} title={t.rich("home.upcomingTitle", em)} href="/catalog?sort=match" more={t("home.browse")} />
          <div className="mt-10 grid gap-3 lg:grid-cols-2">
            {picked.map((o) => <OpportunityCard key={o.id} o={o} locale={locale} match={o.match} />)}
          </div>
        </section>
      )}

      {/* ───────────── Upcoming ───────────── */}
      {upcoming.length > 0 && (
        <section className="container-page mt-24 sm:mt-32">
          <SectionHead eyebrow={t("home.upcomingEyebrow")} title={t.rich("home.upcomingTitle", em)} href="/calendar" more={t("home.seeCalendar")} />
          <div className="mt-10 grid gap-3 lg:grid-cols-2">
            {upcoming.map((o) => <OpportunityCard key={o.id} o={o} locale={locale} />)}
          </div>
        </section>
      )}

      {/* ───────────── Path ───────────── */}
      <section className="container-page mt-24 sm:mt-32">
        <p className="eyebrow">{t("home.pathEyebrow")}</p>
        <h2 className="display-2 mt-3 max-w-3xl">{t.rich("home.pathTitle", em)}</h2>
        <ol className="mt-14 grid gap-x-10 gap-y-12 sm:grid-cols-2 lg:grid-cols-4">
          {(["s1", "s2", "s3", "s4"] as const).map((k, i) => (
            <li key={k} className="border-t border-ink pt-5">
              <span className="font-serif text-[15px] text-muted italic tabular-nums">0{i + 1}</span>
              <h3 className="mt-3 text-[26px] leading-[1.15] tracking-[-0.015em] text-ink">{t(`home.${k}t`)}</h3>
              <p className="mt-3 max-w-[280px] text-[15px] leading-relaxed text-muted">{t(`home.${k}d`)}</p>
            </li>
          ))}
        </ol>
      </section>

      {/* ───────────── CTA ───────────── */}
      <section className="-mb-24 mt-24 bg-[#232220] py-20 text-[#eeeae3] sm:mt-32 sm:py-28 dark:bg-band dark:text-ink">
        <div className="container-page">
          <h2 className="em-lime display-2 max-w-4xl !text-[#eeeae3] dark:!text-ink">{t.rich("home.ctaTitle", em)}</h2>
          <ul className="mt-10 flex flex-wrap gap-x-8 gap-y-3">
            {OPPORTUNITY_TYPES.map((type) => (
              <li key={type}>
                <Link href={`/catalog?type=${type}`} className="font-serif text-[22px] underline decoration-white/30 underline-offset-[6px] transition-colors hover:decoration-accent-300 sm:text-[26px]">
                  {t(`typePlural.${type}`)}
                </Link>
              </li>
            ))}
          </ul>
          <div className="mt-12 flex flex-wrap items-center gap-x-6 gap-y-4">
            <Link href="/catalog" className="btn-primary h-13 px-6 text-[15px] hover:bg-[#eeeae3] hover:text-[#232220]">
              {t("home.browse")} <IconArrowRight className="size-[18px]" />
            </Link>
            <p className="font-serif text-[15px] italic opacity-70">{t("home.ctaNote")}</p>
          </div>
        </div>
      </section>
    </>
  );
}

function SectionHead({ eyebrow, title, href, more }: { eyebrow: string; title: ReactNode; href: string; more: string }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div>
        <p className="eyebrow">{eyebrow}</p>
        <h2 className="display-2 mt-3">{title}</h2>
      </div>
      <Link href={href} className="mark inline-flex items-center gap-1.5 py-0.5 text-[15px] font-medium transition-colors hover:bg-ink hover:text-accent-300">
        {more} <IconArrowRight className="size-4" />
      </Link>
    </div>
  );
}

function Category({ type, count, t, children }: { type: OpportunityType; count: number; t: T; children: ReactNode }) {
  return (
    <Link href={`/catalog?type=${type}`} className="group block border-t border-ink pt-5">
      <p className="font-serif text-[15px] text-muted italic">
        {t(`type.${type}`)} · <span className="tabular-nums">{count}</span>
      </p>
      <h3 className="mt-2 flex items-baseline justify-between gap-4 text-[32px] leading-[1.1] tracking-[-0.02em] text-ink sm:text-[40px]">
        <span className="underline decoration-transparent decoration-1 underline-offset-[8px] transition-colors group-hover:decoration-ink">{t(`typePlural.${type}`)}</span>
        <IconArrowRight className="size-6 shrink-0 -translate-x-2 opacity-0 transition-[opacity,transform] group-hover:translate-x-0 group-hover:opacity-100" />
      </h3>
      <div className="mt-4 text-[15px] leading-relaxed text-stone-600">{children}</div>
    </Link>
  );
}

/** Hero: an index of the nearest deadlines, set like a table of contents. */
function DeadlineIndex({ t, locale, list }: { t: T; locale: Locale; list: PublicOpportunity[] }) {
  const today = new Intl.DateTimeFormat(INTL_LOCALE[locale], { day: "numeric", month: "long", timeZone: "Asia/Tashkent" }).format(new Date());
  return (
    <div>
      <div className="flex items-baseline justify-between gap-3 border-b border-ink pb-3">
        <p className="font-serif text-[17px] text-ink italic">{t("home.boardTitle")}</p>
        <p className="text-[13px] text-muted tabular-nums">{t("home.boardToday", { date: today })}</p>
      </div>
      <ul>
        {list.map((o) => {
          const days = o.days_left ?? 0;
          const closing = days <= 14;
          return (
            <li key={o.id} className="border-b border-edge">
              <Link href={`/opportunities/${o.slug}`} className="group grid grid-cols-[64px_minmax(0,1fr)] items-baseline gap-x-4 py-4 sm:grid-cols-[72px_minmax(0,1fr)_auto]">
                <span className="font-serif text-[34px] leading-none tracking-[-0.03em] text-ink tabular-nums" aria-label={t("home.stamp", { days })}>
                  {days}
                  <span className="ml-1 text-[13px] tracking-normal text-muted">{t("home.boardDays").toLowerCase()}</span>
                </span>
                <span className="min-w-0">
                  <span className="line-clamp-2 text-[16px] leading-snug font-medium text-ink group-hover:underline group-hover:underline-offset-4">{tr(o.title, locale)}</span>
                  <span className="mt-1 block truncate font-serif text-[14px] text-muted italic">
                    {t(`type.${o.type}`)}
                    {o.country ? `, ${countryName(o.country, locale)}` : ""}
                  </span>
                </span>
                <span className={`col-start-2 mt-2 justify-self-start text-[12px] font-semibold sm:col-start-auto sm:mt-0 ${closing ? "mark" : "text-muted"}`}>
                  {closing ? t("home.boardClosing") : t("home.boardOpen")}
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function StatsBand({ items }: { items: [number, string][] }) {
  return (
    <div className="container-page">
      <dl className="grid grid-cols-2 border-t border-ink lg:grid-cols-4">
        {items.map(([n, label], i) => (
          <div key={label} className={`py-6 pr-4 ${i % 2 ? "pl-5 sm:pl-7" : ""} ${i % 2 ? "border-l border-edge" : ""} ${i === 2 ? "lg:border-l lg:pl-7" : ""} ${i > 1 ? "border-t border-edge lg:border-t-0" : ""}`}>
            <dd className="font-serif text-[52px] leading-none tracking-[-0.04em] text-ink tabular-nums sm:text-[68px]">{n}</dd>
            <dt className="mt-3 text-[14px] text-muted">{label}</dt>
          </div>
        ))}
      </dl>
    </div>
  );
}

function TelegramIcon() {
  return (
    <svg aria-hidden viewBox="0 0 24 24" className="h-5 w-5" fill="currentColor">
      <path d="M21.9 4.3 18.7 19.4c-.2 1-.9 1.3-1.8.8l-4.9-3.6-2.4 2.3c-.3.3-.5.5-1 .5l.3-5 9.1-8.2c.4-.4-.1-.6-.6-.2L6.2 13.1l-4.8-1.5c-1-.3-1-1 .2-1.5L20.4 3c.9-.3 1.6.2 1.5 1.3Z" />
    </svg>
  );
}
