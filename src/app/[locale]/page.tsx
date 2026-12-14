import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import type { ReactNode } from "react";
import { IconArrowRight, IconBell, IconSearch, IconStar, IconFile, TYPE_ICON } from "@/components/icons";
import { OpportunityCard } from "@/components/OpportunityCard";
import { Link } from "@/i18n/navigation";
import { getCurrentUser } from "@/lib/auth/session";
import { isPro } from "@/lib/pro";
import { ProPromo } from "@/components/ProPromo";
import { OPPORTUNITY_TYPES } from "@/lib/constants";
import { deadlineSummary } from "@/lib/deadline";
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

const DOT: Record<string, string> = {
  olympiad: "bg-[#ff8ab5]",
  contest_grant: "bg-[#ffc533]",
  summer_program: "bg-accent-400",
  scholarship: "bg-[#8ab8ff]",
};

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
      <section className="relative">
        <div aria-hidden className="pointer-events-none absolute inset-x-0 -top-[72px] bottom-0 overflow-hidden [mask-image:linear-gradient(to_bottom,black_50%,transparent)]">
          <div className="absolute -top-40 -left-40 size-[560px] rounded-full bg-brand-200/50 blur-[120px]" />
          <div className="absolute top-20 -right-40 size-[520px] rounded-full bg-accent-300/30 blur-[120px]" />
        </div>
        <div className="container-page relative grid items-center gap-8 pt-10 pb-10 sm:pt-16 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)] lg:gap-6 lg:pt-20 lg:pb-16">
          <div data-enter>
            <p className="inline-flex items-center gap-2 rounded-full bg-surface py-1 pr-3.5 pl-1 text-[13px] font-semibold text-ink shadow-[0_1px_2px_rgb(15_31_25/0.06),0_0_0_1px_rgb(15_31_25/0.06)]">
              <span className="rounded-full bg-accent-500 px-2 py-0.5 text-[11px] font-extrabold text-white">{t("home.badgeNew")}</span>
              {t("home.badge", { count: total })}
            </p>
            <h1 className="display-1 em-warm mt-6">{t.rich("home.title", em)}</h1>
            <p className="mt-6 max-w-lg text-[17px] leading-relaxed text-muted">{t("home.lead")}</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/catalog" className="btn-primary h-13 rounded-[14px] px-6 text-[15px]">
                {t("home.browse")} <IconArrowRight className="size-[18px]" />
              </Link>
              {tg && (
                <a href={tg} className="btn-secondary h-13 rounded-[14px] px-6 text-[15px]" target="_blank" rel="noopener noreferrer">
                  <TelegramIcon /> {t("nav.openTelegram")}
                </a>
              )}
            </div>
          </div>

          <div className="relative">
            <span aria-hidden className="sticker pointer-events-none absolute z-10 grid size-12 place-items-center rounded-2xl bg-surface text-2xl shadow-[0_0_0_2px_var(--color-edge),0_4px_0_var(--color-edge-strong)] sm:size-14 sm:text-3xl -top-5 left-4 sm:-top-7 sm:-left-5" style={{ "--r": "-10deg", "--d": "0.35s" } as React.CSSProperties}>🏆</span>
            <span aria-hidden className="sticker pointer-events-none absolute z-10 grid size-12 place-items-center rounded-2xl bg-surface text-2xl shadow-[0_0_0_2px_var(--color-edge),0_4px_0_var(--color-edge-strong)] sm:size-14 sm:text-3xl -top-6 right-6 sm:-top-8 sm:right-10" style={{ "--r": "8deg", "--d": "0.5s" } as React.CSSProperties}>🎓</span>
            <span aria-hidden className="sticker pointer-events-none absolute z-10 grid size-12 place-items-center rounded-2xl bg-surface text-2xl shadow-[0_0_0_2px_var(--color-edge),0_4px_0_var(--color-edge-strong)] sm:size-14 sm:text-3xl -bottom-5 -right-1 sm:-bottom-7 sm:-right-4" style={{ "--r": "-6deg", "--d": "0.65s" } as React.CSSProperties}>🚀</span>
            <DepartureBoard t={tt} locale={locale} list={upcoming.slice(0, 5)} />
          </div>
        </div>

        <StatsBand
          items={[
            [total, t("home.statTotal")],
            [countries, t("home.statCountries")],
            [free, t("home.statFree")],
            [closingSoon, t("home.statSoon")],
          ]}
        />
      </section>

      {/* ───────────── Categories bento ───────────── */}
      <section className="container-page mt-20 sm:mt-28">
        <p className="eyebrow">{t("home.categoriesEyebrow")}</p>
        <h2 className="display-2 mt-3 max-w-3xl">{t.rich("home.categoriesTitle", em)}</h2>
        <div className="mt-10 grid gap-3 sm:gap-4 lg:grid-cols-3">
          <BentoOlympiad t={tt} locale={locale} count={counts.olympiad} list={of("olympiad").slice(0, 3)} />
          <BentoCard
            type="contest_grant"
            count={counts.contest_grant}
            label={t("typePlural.contest_grant")}
            className="bg-surface shadow-[0_1px_2px_rgb(15_31_25/0.04),0_14px_36px_-18px_rgb(15_31_25/0.16)]"
            numClass="text-contest"
          >
            <MiniTicket o={of("contest_grant")[0]} t={tt} locale={locale} />
          </BentoCard>
          <BentoCard
            type="summer_program"
            count={counts.summer_program}
            label={t("typePlural.summer_program")}
            className="bg-gradient-to-br from-[#c9f7e6] to-[#7fe3c2] dark:from-[#0d3b31] dark:to-[#0f5a47]"
            numClass="text-summer"
          >
            <Chips items={topCountries(of("summer_program"), locale, 4)} tone="bg-white/60 text-ink dark:bg-white/10" />
          </BentoCard>
          <BentoCard
            type="scholarship"
            count={counts.scholarship}
            label={t("typePlural.scholarship")}
            className="bg-gradient-to-br from-brand-600 to-brand-800 text-white lg:col-span-2"
            numClass="text-white"
            labelClass="text-white"
            dark
          >
            <Chips items={topCountries(of("scholarship"), locale, 6)} tone="bg-white/12 text-white ring-1 ring-white/20" />
          </BentoCard>
        </div>
      </section>

      {user && !profile && (
        <section className="container-page mt-12">
          <div className="surface flex flex-col gap-4 p-6 sm:flex-row sm:items-center sm:justify-between">
            <p className="max-w-xl text-[15px] font-medium text-ink">{t("home.fillProfile")}</p>
            <Link href="/profile" className="btn-primary shrink-0 rounded-[12px] px-5">{t("home.toProfile")}</Link>
          </div>
        </section>
      )}

      {picked.length > 0 && (
        <section className="container-page mt-24">
          <SectionHead eyebrow={t("home.forYou")} title={t.rich("home.upcomingTitle", em)} href="/catalog?sort=match" more={t("home.browse")} />
          <div className="mt-8 grid gap-3 lg:grid-cols-2">
            {picked.map((o) => <OpportunityCard key={o.id} o={o} locale={locale} match={o.match} />)}
          </div>
        </section>
      )}

      {/* ───────────── Upcoming ───────────── */}
      {upcoming.length > 0 && (
        <section className="container-page mt-24 sm:mt-32">
          <SectionHead eyebrow={t("home.upcomingEyebrow")} title={t.rich("home.upcomingTitle", em)} href="/calendar" more={t("home.seeCalendar")} />
          <div className="mt-8 grid gap-3 lg:grid-cols-2">
            {upcoming.map((o) => <OpportunityCard key={o.id} o={o} locale={locale} />)}
          </div>
        </section>
      )}

      {!isPro(user) && <ProPromo url={telegramBotLink("pro")} />}

      {/* ───────────── Path ───────────── */}
      <section className="mt-24 bg-surface py-20 sm:mt-32 sm:py-28">
        <div className="container-page">
          <div className="text-center">
            <p className="eyebrow">{t("home.pathEyebrow")}</p>
            <h2 className="display-2 mx-auto mt-3 max-w-3xl">{t.rich("home.pathTitle", em)}</h2>
          </div>
          <div className="relative mt-14">
            <svg viewBox="0 0 1000 140" preserveAspectRatio="none" className="absolute inset-x-0 top-0 hidden h-[140px] w-full lg:block" aria-hidden>
              <path d="M20 70 C 160 -10, 280 150, 380 70 S 620 -10, 700 70 S 900 150, 980 60" fill="none" stroke="var(--color-brand-100)" strokeWidth="14" strokeLinecap="round" />
            </svg>
            <ol className="relative grid gap-8 sm:grid-cols-2 lg:grid-cols-4 lg:gap-6">
              {([
                ["s1", IconSearch, "lg:pt-[52px]"],
                ["s2", IconStar, "lg:pt-[92px]"],
                ["s3", IconBell, "lg:pt-[36px]"],
                ["s4", IconFile, "lg:pt-[80px]"],
              ] as const).map(([k, Icon, pad], i) => (
                <li key={k} className={pad}>
                  <span className={`relative grid size-12 place-items-center rounded-full ring-8 ${i === 3 ? "bg-accent-500 text-white ring-accent-100" : "bg-brand-700 text-white ring-brand-50"}`}>
                    <Icon className="size-[22px]" />
                  </span>
                  <h3 className="mt-5 text-[19px] font-extrabold tracking-[-0.02em] text-ink">
                    <span className="mr-1.5 text-stone-300 tabular-nums">0{i + 1}</span>
                    {t(`home.${k}t`)}
                  </h3>
                  <p className="mt-2 max-w-[260px] text-[14px] leading-relaxed text-muted">{t(`home.${k}d`)}</p>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </section>

      {/* ───────────── CTA ───────────── */}
      <section className="container-page mt-24">
        <div className="relative overflow-hidden rounded-[32px] bg-gradient-to-br from-brand-600 via-brand-700 to-brand-900 px-6 py-14 text-center text-white shadow-[0_40px_80px_-40px_rgb(24_83_63/0.8)] sm:px-12 sm:py-20">
          <div aria-hidden className="pointer-events-none absolute -top-24 -right-16 size-72 rounded-full bg-white/[0.07]" />
          <div aria-hidden className="pointer-events-none absolute -bottom-32 -left-20 size-80 rounded-full bg-accent-400/25 blur-3xl" />
          <h2 className="relative text-[34px] leading-[1.05] font-extrabold tracking-[-0.02em] sm:text-6xl [&_em]:font-display [&_em]:font-medium [&_em]:text-accent-300">
            {t.rich("home.ctaTitle", em)}
          </h2>
          <div className="relative mx-auto mt-8 flex max-w-2xl flex-wrap justify-center gap-2">
            {OPPORTUNITY_TYPES.map((type) => {
              const Icon = TYPE_ICON[type];
              return (
                <Link key={type} href={`/catalog?type=${type}`} className="inline-flex items-center gap-2 rounded-full bg-white/10 px-4 py-2 text-[14px] font-bold ring-1 ring-white/25 transition-colors hover:bg-white/20">
                  <Icon className="size-4" /> {t(`typePlural.${type}`)}
                </Link>
              );
            })}
          </div>
          <div className="relative mt-8 flex flex-wrap justify-center gap-3">
            <Link href="/catalog" className="btn h-13 rounded-[14px] bg-white px-6 text-[15px] text-brand-800 hover:bg-white/90">
              {t("home.browse")} <IconArrowRight className="size-[18px]" />
            </Link>
          </div>
          <p className="relative mt-5 text-[13px] text-white/75">{t("home.ctaNote")}</p>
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
      <Link href={href} className="inline-flex items-center gap-1.5 rounded-[12px] px-3 py-2 text-[14px] font-bold text-brand-700 dark:text-brand-300 hover:bg-brand-50">
        {more} <IconArrowRight className="size-4" />
      </Link>
    </div>
  );
}

function BentoCard({
  type,
  count,
  label,
  className,
  numClass,
  labelClass = "text-ink",
  dark = false,
  children,
}: {
  type: OpportunityType;
  count: number;
  label: string;
  className: string;
  numClass: string;
  labelClass?: string;
  dark?: boolean;
  children?: ReactNode;
}) {
  const Icon = TYPE_ICON[type];
  return (
    <Link href={`/catalog?type=${type}`} className={`group relative flex min-h-[260px] flex-col overflow-hidden rounded-[28px] p-6 transition-transform duration-300 hover:-translate-y-1 sm:p-7 ${className}`}>
      <Icon className={`pointer-events-none absolute -right-8 -bottom-8 size-48 transition-transform duration-500 group-hover:-rotate-6 ${dark ? "text-white/[0.07]" : "text-black/[0.04]"}`} />
      <div className="flex items-start justify-between">
        <span className={`text-[20px] font-extrabold tracking-[-0.02em] ${labelClass}`}>{label}</span>
        <IconArrowRight className={`size-5 -translate-x-1 opacity-0 transition-[opacity,transform] group-hover:translate-x-0 group-hover:opacity-100 ${labelClass}`} />
      </div>
      <span className={`mt-1 text-[64px] leading-none font-extrabold tracking-[-0.05em] tabular-nums ${numClass}`}>{count}</span>
      <div className="relative mt-auto pt-6">{children}</div>
    </Link>
  );
}

function BentoOlympiad({ t, locale, count, list }: { t: T; locale: Locale; count: number; list: PublicOpportunity[] }) {
  return (
    <Link
      href="/catalog?type=olympiad"
      className="group relative flex min-h-[260px] flex-col overflow-hidden rounded-[28px] bg-gradient-to-br from-[#ff5c8a] to-[#ff7a45] p-6 text-white shadow-[0_6px_0_#c93a63] transition-transform duration-300 hover:-translate-y-1 sm:p-7 lg:col-span-2"
    >
      <div aria-hidden className="pointer-events-none absolute -top-20 -right-10 size-72 rounded-full bg-[#ffd65c]/40 blur-[90px]" />
      <div aria-hidden className="pointer-events-none absolute -bottom-24 left-10 size-60 rounded-full bg-accent-500/20 blur-[80px]" />
      <div className="relative grid gap-6 sm:grid-cols-[auto_1fr] sm:items-end">
        <div>
          <span className="text-[20px] font-extrabold tracking-[-0.02em]">{t("typePlural.olympiad")}</span>
          <span className="mt-1 block text-[64px] leading-none font-extrabold tracking-[-0.05em] text-white tabular-nums">{count}</span>
        </div>
        <ul className="space-y-2 rounded-[18px] bg-white/[0.06] p-3 ring-1 ring-white/10 backdrop-blur">
          {list.map((o) => {
            const d = deadlineSummary(o, t, locale);
            return (
              <li key={o.id} className="flex items-center gap-3 rounded-[12px] bg-white/[0.04] px-3 py-2.5">
                <span className="w-12 shrink-0 text-center">
                  <span className="block text-[20px] leading-none font-extrabold tabular-nums">{d.stub.value}</span>
                  <span className="mt-0.5 block text-[10px] leading-tight text-white/50">{d.stub.unit}</span>
                </span>
                <span className="line-clamp-2 text-[14px] leading-snug font-semibold">{tr(o.title, locale)}</span>
              </li>
            );
          })}
        </ul>
      </div>
    </Link>
  );
}

function MiniTicket({ o, t, locale }: { o?: PublicOpportunity; t: T; locale: Locale }) {
  if (!o) return null;
  const d = deadlineSummary(o, t, locale);
  return (
    <div className="flex items-center gap-3 rounded-[16px] bg-stone-50 p-3 ring-1 ring-stone-900/[0.05]">
      <span className="grid size-12 shrink-0 place-items-center rounded-[12px] bg-contest-soft text-center text-contest">
        <span>
          <span className="block text-[18px] leading-none font-extrabold tabular-nums">{d.stub.value}</span>
        </span>
      </span>
      <span className="min-w-0">
        <span className="block truncate text-[14px] font-bold text-ink">{tr(o.title, locale)}</span>
        <span className="block text-[12px] text-muted">{d.main}</span>
      </span>
    </div>
  );
}

function Chips({ items, tone }: { items: string[]; tone: string }) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {items.map((c) => (
        <span key={c} className={`rounded-full px-3 py-1.5 text-[13px] font-bold ${tone}`}>{c}</span>
      ))}
    </div>
  );
}

/** Hero: an airport-style departures board, but for deadlines. */
function DepartureBoard({ t, locale, list }: { t: T; locale: Locale; list: PublicOpportunity[] }) {
  const today = new Intl.DateTimeFormat(INTL_LOCALE[locale], { day: "numeric", month: "long", timeZone: "Asia/Tashkent" }).format(new Date());
  return (
    <div className="relative mx-auto w-full max-w-[560px] lg:mr-0">
      <div aria-hidden className="absolute inset-x-8 -bottom-4 h-10 rounded-[28px] bg-brand-900/20 blur-2xl" />
      <div className="relative overflow-hidden rounded-[28px] bg-[#14213d] p-4 text-white shadow-[0_40px_80px_-40px_rgb(20_33_61/0.9)] sm:p-5">
        <div aria-hidden className="pointer-events-none absolute -top-24 -right-16 size-64 rounded-full bg-brand-500/30 blur-[80px]" />
        <div className="relative flex items-center justify-between gap-3 px-1">
          <p className="flex items-center gap-2 text-[12px] font-extrabold tracking-[0.14em] text-white/90 uppercase">
            <span className="relative flex size-2">
              <span className="absolute inset-0 animate-ping rounded-full bg-accent-400 opacity-70 motion-reduce:animate-none" />
              <span className="relative size-2 rounded-full bg-accent-400" />
            </span>
            {t("home.boardTitle")}
          </p>
          <p className="text-[12px] font-semibold text-white/50 tabular-nums">{t("home.boardToday", { date: today })}</p>
        </div>
        <div className="relative mt-4 grid grid-cols-[76px_minmax(0,1fr)] sm:grid-cols-[76px_minmax(0,1fr)_auto] gap-x-3 px-1 pb-2 text-[10px] font-bold tracking-[0.12em] text-white/35 uppercase">
          <span>{t("home.boardDays")}</span>
          <span>{t("home.boardWhat")}</span>
          <span className="hidden text-right sm:block">{t("home.boardStatus")}</span>
        </div>
        <ul className="relative space-y-1.5">
          {list.map((o) => {
            const days = o.days_left ?? 0;
            const digits = String(Math.min(days, 999)).padStart(3, "0").split("");
            const closing = days <= 14;
            return (
              <li key={o.id}>
                <Link
                  href={`/opportunities/${o.slug}`}
                  className="grid grid-cols-[76px_minmax(0,1fr)] sm:grid-cols-[76px_minmax(0,1fr)_auto] items-center gap-x-3 rounded-[14px] bg-white/[0.04] px-1 py-2 ring-1 ring-white/[0.06] transition-colors hover:bg-white/[0.09]"
                >
                  <span className="flex gap-[3px] pl-1.5" aria-label={t("home.stamp", { days })}>
                    {digits.map((d, i) => (
                      <span
                        key={i}
                        className={`relative grid h-8 w-[20px] place-items-center rounded-[5px] bg-[#0b142a] text-[17px] font-extrabold tabular-nums shadow-[inset_0_-1px_0_rgb(255_255_255/0.06)] after:absolute after:inset-x-0 after:top-1/2 after:h-px after:bg-black/60 ${
                          i < digits.length - String(days).length ? "text-white/15" : closing ? "text-accent-300" : "text-[#eef3fb]"
                        }`}
                      >
                        {d}
                      </span>
                    ))}
                  </span>
                  <span className="min-w-0">
                    <span className="flex items-baseline gap-2 sm:items-center">
                      <span className={`size-1.5 shrink-0 -translate-y-0.5 sm:translate-y-0 rounded-full ${DOT[o.type]}`} />
                      <span className="line-clamp-2 text-[14px] leading-snug font-bold sm:truncate">{tr(o.title, locale)}</span>
                    </span>
                    <span className="mt-0.5 block truncate pl-3.5 text-[11px] font-semibold text-white/45">
                      {t(`type.${o.type}`)}
                      {o.country ? ` · ${countryName(o.country, locale)}` : ""}
                    </span>
                  </span>
                  <span
                    className={`mr-1.5 hidden rounded-[7px] px-2 sm:inline-block py-1 text-[10px] font-extrabold tracking-[0.08em] whitespace-nowrap uppercase ${
                      closing ? "bg-accent-500 text-white" : "bg-brand-500/25 text-[#b5d2ff]"
                    }`}
                  >
                    {closing ? t("home.boardClosing") : t("home.boardOpen")}
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
        <Link href="/calendar" className="relative mt-3 flex items-center justify-center gap-1.5 rounded-[14px] py-2.5 text-[13px] font-bold text-white/70 transition-colors hover:bg-white/[0.06] hover:text-white">
          {t("home.seeCalendar")} <IconArrowRight className="size-4" />
        </Link>
      </div>
    </div>
  );
}

function StatsBand({ items }: { items: [number, string][] }) {
  return (
    <div className="container-page relative pb-4">
      <dl className="grid grid-cols-2 overflow-hidden rounded-[24px] bg-surface shadow-[0_1px_2px_rgb(15_31_25/0.04),0_14px_36px_-18px_rgb(15_31_25/0.16)] lg:grid-cols-4">
        {items.map(([n, label], i) => (
          <div key={label} className={`px-5 py-5 sm:px-7 sm:py-6 ${i % 2 ? "border-l border-stone-900/[0.06]" : ""} ${i > 1 ? "border-t border-stone-900/[0.06] lg:border-t-0" : ""} ${i === 2 ? "lg:border-l" : ""}`}>
            <dt className="text-[13px] font-semibold text-muted">{label}</dt>
            <dd className={`mt-1 text-[40px] leading-none font-extrabold tracking-[-0.05em] tabular-nums sm:text-[48px] ${i === 3 ? "text-accent-500" : "text-brand-700 dark:text-brand-300"}`}>{n}</dd>
          </div>
        ))}
      </dl>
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
