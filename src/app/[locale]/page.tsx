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
          <p className="rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-900">{t("errors.forbidden")}</p>
        </div>
      )}

      {/* ───────────── Hero ───────────── */}
      <section className="container-page pt-12 pb-12 sm:pt-20 lg:pt-24">
        <div data-enter>
          <p className="eyebrow">
            <span className="size-1.5 rounded-full bg-pop-coral" /> {t("home.badge", { count: total })}
          </p>
          <h1 className="display-1 mt-6 max-w-[11ch]">{t.rich("home.title", em)}</h1>
          <div className="mt-8 flex flex-col gap-8 lg:flex-row lg:items-end lg:justify-between">
            <p className="lead max-w-xl">{t("home.lead")}</p>
            <div className="flex shrink-0 flex-wrap gap-3">
              <Link href="/catalog" className="btn-primary h-14 px-7 text-[16px]">
                {t("home.browse")} <IconArrowRight className="size-[18px]" />
              </Link>
              {tg && (
                <a href={tg} className="btn-secondary h-14 px-7 text-[16px]" target="_blank" rel="noopener noreferrer">
                  <TelegramIcon /> {t("nav.openTelegram")}
                </a>
              )}
            </div>
          </div>
        </div>
      </section>

      <section className="container-page grid gap-3 sm:gap-4 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
        <DeadlineBoard t={tt} locale={locale} list={upcoming.slice(0, 5)} />
        <div className="grid grid-cols-2 gap-3 sm:gap-4">
          {([
            [total, t("home.statTotal"), "bg-accent-400 text-[#242628]"],
            [countries, t("home.statCountries"), "bg-pop-blue text-[#242628]"],
            [free, t("home.statFree"), "bg-pop-orchid text-[#242628]"],
            [closingSoon, t("home.statSoon"), "bg-pop-peach text-[#242628]"],
          ] as const).map(([n, label, tone]) => (
            <div key={label} className={`flex min-h-[170px] flex-col justify-between rounded-[28px] p-5 sm:p-6 ${tone}`}>
              <span className="font-display text-[64px] leading-[0.85] font-bold tabular-nums sm:text-[84px]">{n}</span>
              <span className="text-[14px] leading-snug font-medium">{label}</span>
            </div>
          ))}
        </div>
      </section>

      {!isPro(user) && <ProPromo url={telegramBotLink("pro")} />}

      {/* ───────────── Categories ───────────── */}
      <section className="container-page mt-24 sm:mt-32">
        <p className="eyebrow">{t("home.categoriesEyebrow")}</p>
        <h2 className="display-2 mt-4 max-w-4xl">{t.rich("home.categoriesTitle", em)}</h2>
        <div className="mt-10 grid gap-3 sm:gap-4 md:grid-cols-2">
          <Category type="olympiad" count={counts.olympiad} t={tt} tone="bg-pop-orchid text-[#242628]">
            <TitleList items={of("olympiad").slice(0, 3).map((o) => tr(o.title, locale))} />
          </Category>
          <Category type="contest_grant" count={counts.contest_grant} t={tt} tone="bg-pop-coral text-white">
            <TitleList items={of("contest_grant").slice(0, 3).map((o) => tr(o.title, locale))} />
          </Category>
          <Category type="summer_program" count={counts.summer_program} t={tt} tone="bg-accent-400 text-[#242628]">
            <Pills items={topCountries(of("summer_program"), locale, 5)} />
          </Category>
          <Category type="scholarship" count={counts.scholarship} t={tt} tone="bg-pop-blue text-[#242628]">
            <Pills items={topCountries(of("scholarship"), locale, 6)} />
          </Category>
        </div>
      </section>

      {user && !profile && (
        <section className="container-page mt-12">
          <div className="surface flex flex-col gap-4 p-6 sm:flex-row sm:items-center sm:justify-between">
            <p className="max-w-xl text-[16px] font-medium text-ink">{t("home.fillProfile")}</p>
            <Link href="/profile" className="btn-primary shrink-0">{t("home.toProfile")}</Link>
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
        <h2 className="display-2 mt-4 max-w-4xl">{t.rich("home.pathTitle", em)}</h2>
        <ol className="mt-10 grid gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-4">
          {(["s1", "s2", "s3", "s4"] as const).map((k, i) => (
            <li key={k} className="flex flex-col rounded-[28px] bg-surface p-6">
              <span className={`grid size-11 place-items-center rounded-full font-mono text-[14px] font-medium ${["bg-accent-400 text-[#242628]", "bg-pop-blue text-[#242628]", "bg-pop-orchid text-[#242628]", "bg-brand-800 text-white"][i]}`}>0{i + 1}</span>
              <h3 className="mt-8 font-display text-[30px] leading-none font-semibold text-brand-800 dark:text-ink">{t(`home.${k}t`)}</h3>
              <p className="mt-3 text-[15px] leading-relaxed text-muted">{t(`home.${k}d`)}</p>
            </li>
          ))}
        </ol>
      </section>

      {/* ───────────── CTA ───────────── */}
      <section className="container-page mt-24 sm:mt-32">
        <div className="rounded-[36px] bg-accent-400 px-6 py-14 text-center text-[#242628] sm:px-12 sm:py-20">
          <h2 className="display-2 mx-auto max-w-4xl !text-brand-800 [&_em]:!bg-brand-800 [&_em]:!text-accent-400">{t.rich("home.ctaTitle", em)}</h2>
          <div className="mx-auto mt-8 flex max-w-2xl flex-wrap justify-center gap-2">
            {OPPORTUNITY_TYPES.map((type) => (
              <Link key={type} href={`/catalog?type=${type}`} className="rounded-full bg-white/60 px-4 py-2 text-[15px] font-semibold transition-colors hover:bg-white">
                {t(`typePlural.${type}`)}
              </Link>
            ))}
          </div>
          <div className="mt-8">
            <Link href="/catalog" className="btn h-14 bg-brand-800 px-7 text-[16px] text-white hover:bg-[#242628]">
              {t("home.browse")} <IconArrowRight className="size-[18px]" />
            </Link>
          </div>
          <p className="mt-5 text-[13px] font-medium opacity-70">{t("home.ctaNote")}</p>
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
        <h2 className="display-2 mt-4">{title}</h2>
      </div>
      <Link href={href} className="btn-secondary min-h-11">
        {more} <IconArrowRight className="size-4" />
      </Link>
    </div>
  );
}

function Category({ type, count, t, tone, children }: { type: OpportunityType; count: number; t: T; tone: string; children: ReactNode }) {
  return (
    <Link href={`/catalog?type=${type}`} className={`group flex min-h-[300px] flex-col rounded-[36px] p-7 transition-transform duration-200 hover:-translate-y-1 sm:p-9 ${tone}`}>
      <div className="flex items-start justify-between gap-4">
        <h3 className="font-display text-[44px] leading-[0.92] font-bold sm:text-[60px]">{t(`typePlural.${type}`)}</h3>
        <span className="grid size-12 shrink-0 place-items-center rounded-full bg-[#242628] text-white transition-transform group-hover:rotate-[-45deg]">
          <IconArrowRight className="size-5" />
        </span>
      </div>
      <p className="mt-2 font-mono text-[13px] font-medium uppercase opacity-80 tabular-nums">{count} · {t(`type.${type}`)}</p>
      <div className="mt-auto pt-8">{children}</div>
    </Link>
  );
}

function TitleList({ items }: { items: string[] }) {
  return (
    <ul className="space-y-2">
      {items.map((x) => (
        <li key={x} className="truncate rounded-full bg-white/35 px-4 py-2 text-[14px] font-medium">{x}</li>
      ))}
    </ul>
  );
}

function Pills({ items }: { items: string[] }) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {items.map((c) => (
        <span key={c} className="rounded-full bg-white/45 px-3.5 py-1.5 text-[14px] font-semibold">{c}</span>
      ))}
    </div>
  );
}

/** Hero: the nearest deadlines on a deep-teal campaign panel. */
function DeadlineBoard({ t, locale, list }: { t: T; locale: Locale; list: PublicOpportunity[] }) {
  const today = new Intl.DateTimeFormat(INTL_LOCALE[locale], { day: "numeric", month: "long", timeZone: "Asia/Tashkent" }).format(new Date());
  return (
    <div className="rounded-[36px] bg-pop-teal p-5 text-white sm:p-7">
      <div className="flex items-center justify-between gap-3">
        <p className="font-display text-[30px] leading-none font-semibold">{t("home.boardTitle")}</p>
        <p className="rounded-full bg-white/10 px-3 py-1 font-mono text-[11px] tracking-[0.06em] text-white/80 uppercase">{t("home.boardToday", { date: today })}</p>
      </div>
      <ul className="mt-5 space-y-2">
        {list.map((o) => {
          const days = o.days_left ?? 0;
          const closing = days <= 14;
          return (
            <li key={o.id}>
              <Link href={`/opportunities/${o.slug}`} className="grid grid-cols-[64px_minmax(0,1fr)] items-center gap-x-4 rounded-[20px] bg-white/[0.07] px-4 py-3 transition-colors hover:bg-white/[0.14] sm:grid-cols-[72px_minmax(0,1fr)_auto]">
                <span className="font-display text-[42px] leading-none font-bold text-accent-400 tabular-nums" aria-label={t("home.stamp", { days })}>
                  {days}
                </span>
                <span className="min-w-0">
                  <span className="line-clamp-2 text-[15px] leading-snug font-semibold sm:truncate">{tr(o.title, locale)}</span>
                  <span className="mt-0.5 block truncate text-[12px] text-white/60">
                    {t(`type.${o.type}`)}
                    {o.country ? ` · ${countryName(o.country, locale)}` : ""}
                  </span>
                </span>
                <span className={`hidden rounded-full px-3 py-1 text-[11px] font-semibold whitespace-nowrap sm:inline-block ${closing ? "bg-pop-coral text-white" : "bg-white/12 text-white/80"}`}>
                  {closing ? t("home.boardClosing") : t("home.boardOpen")}
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
      <Link href="/calendar" className="mt-4 inline-flex min-h-11 items-center gap-1.5 rounded-full bg-accent-400 px-5 text-[14px] font-semibold text-[#242628] hover:bg-accent-300">
        {t("home.seeCalendar")} <IconArrowRight className="size-4" />
      </Link>
    </div>
  );
}

function TelegramIcon() {
  return (
    <svg aria-hidden viewBox="0 0 24 24" className="h-5 w-5" fill="#229ED9">
      <path d="M21.9 4.3 18.7 19.4c-.2 1-.9 1.3-1.8.8l-4.9-3.6-2.4 2.3c-.3.3-.5.5-1 .5l.3-5 9.1-8.2c.4-.4-.1-.6-.6-.2L6.2 13.1l-4.8-1.5c-1-.3-1-1 .2-1.5L20.4 3c.9-.3 1.6.2 1.5 1.3Z" />
    </svg>
  );
}
