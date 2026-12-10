import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { OpportunityCard } from "@/components/OpportunityCard";
import { IconArrowRight, TYPE_ICON } from "@/components/icons";
import { Ticket, TypeLabel } from "@/components/ui/ticket";
import { Link } from "@/i18n/navigation";
import { getCurrentUser } from "@/lib/auth/session";
import { OPPORTUNITY_TYPES } from "@/lib/constants";
import { deadlineSummary } from "@/lib/deadline";
import type { T } from "@/lib/translator";
import { tr } from "@/lib/types";
import { pageLocale, type SearchParams } from "@/lib/locale";
import { rankOpportunities } from "@/lib/matching";
import { countsByType, listPublic, upcomingDeadlines } from "@/lib/opportunities";
import { matchProfileOf } from "@/lib/profile";
import { alternates, telegramBotLink } from "@/lib/site";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  return { alternates: alternates(locale, "/") };
}

const TYPE_TONE: Record<string, string> = {
  olympiad: "bg-olympiad-soft text-olympiad",
  contest_grant: "bg-contest-soft text-contest",
  summer_program: "bg-summer-soft text-summer",
  scholarship: "bg-scholarship-soft text-scholarship",
};

export default async function Home({ params, searchParams }: { params: Promise<{ locale: string }>; searchParams: SearchParams }) {
  const locale = await pageLocale(params);
  const sp = await searchParams;
  const t = await getTranslations();
  const user = await getCurrentUser();
  const profile = matchProfileOf(user);
  const [counts, upcoming, all] = await Promise.all([countsByType(), upcomingDeadlines(9), profile ? listPublic({}) : Promise.resolve([])]);
  const picked = profile ? rankOpportunities(all, profile).slice(0, 4) : [];
  const tg = telegramBotLink();
  const hero = upcoming.slice(0, 3);
  const rest = upcoming.slice(3, 9);
  const total = OPPORTUNITY_TYPES.reduce((n, type) => n + (counts[type] ?? 0), 0);

  return (
    <>
      {sp.forbidden && (
        <div className="container-page mt-4">
          <p className="rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-900">{t("errors.forbidden")}</p>
        </div>
      )}

      <section className="relative overflow-hidden border-b border-stone-200/70">
        <div className="container-page grid items-center gap-10 py-10 sm:py-16 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] lg:gap-16 lg:py-24">
          <div>
            <p className="inline-flex items-center gap-2 rounded-full border border-stone-300/80 bg-white/70 px-3 py-1 text-[13px] font-medium text-stone-600">
              <span className="size-1.5 rounded-full bg-accent-500" aria-hidden />
              {t("catalog.found", { count: total })}
            </p>
            <h1 className="mt-5 font-display text-[44px] leading-[0.98] font-semibold tracking-[-0.03em] text-ink sm:text-7xl">
              {t("home.title")}
            </h1>
            <p className="mt-5 max-w-xl text-[17px] leading-relaxed text-stone-600">{t("home.lead")}</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/catalog" className="btn-primary h-13 rounded-full px-6 text-[15px]">
                {t("home.browse")} <IconArrowRight className="size-[18px]" />
              </Link>
              {tg && (
                <a href={tg} className="btn-secondary h-13 rounded-full px-6 text-[15px]" target="_blank" rel="noopener noreferrer">
                  <TelegramIcon /> {t("nav.openTelegram")}
                </a>
              )}
            </div>
            <ul className="mt-10 hidden max-w-xl sm:grid gap-x-6 gap-y-2 text-[13px] text-stone-600 sm:grid-cols-3">
              {(["how1", "how2", "how3"] as const).map((k) => (
                <li key={k} className="flex gap-2 border-t border-stone-300/70 pt-3">{t(`home.${k}`)}</li>
              ))}
            </ul>
          </div>

          {hero.length > 0 && (
            <div className="relative mx-auto w-full max-w-md lg:max-w-none">
              <p className="mb-4 text-[11px] font-semibold tracking-[0.12em] text-stone-500 uppercase">{t("home.upcoming")}</p>
              <div className="relative">
                {hero.map((o, i) => {
                  const d = deadlineSummary(o, t as unknown as T, locale);
                  const tilt = ["-rotate-[1.5deg]", "rotate-[1.2deg] lg:translate-x-6", "-rotate-[0.6deg] lg:-translate-x-2"][i];
                  return (
                    <Link key={o.id} href={`/opportunities/${o.slug}`} className={`relative block transition-transform duration-300 hover:z-10 hover:rotate-0 ${i ? "-mt-3" : ""} ${tilt}`}>
                      <Ticket stub={d.stub} pageBg="bg-paper" edge="border-stone-200" className="border-stone-200 bg-white shadow-[0_18px_40px_-24px_rgb(13_46_35/0.45)]">
                        <TypeLabel type={o.type} label={t(`type.${o.type}`)} />
                        <span className="line-clamp-2 text-[16px] leading-snug font-semibold text-ink">{tr(o.title, locale)}</span>
                        <span className="text-[13px] text-stone-500">{d.main}</span>
                      </Ticket>
                    </Link>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </section>

      <section className="container-page mt-12 sm:mt-16">
        <div className="mb-5 flex items-end justify-between gap-4">
          <h2 className="font-display text-3xl font-semibold tracking-[-0.02em] sm:text-4xl">{t("home.categories")}</h2>
        </div>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {OPPORTUNITY_TYPES.map((type) => {
            const Icon = TYPE_ICON[type];
            return (
              <Link key={type} href={`/catalog?type=${type}`} className={`group relative flex min-h-44 flex-col justify-between overflow-hidden rounded-[24px] p-5 transition-transform hover:-translate-y-0.5 sm:min-h-56 sm:p-6 ${TYPE_TONE[type]}`}>
                <Icon className="size-7 sm:size-8" />
                <Icon className="pointer-events-none absolute -right-6 -bottom-6 size-40 opacity-[0.07] transition-transform duration-500 group-hover:-rotate-6" />
                <span>
                  <span className="block font-display text-5xl leading-none font-semibold tracking-[-0.03em] tabular-nums sm:text-6xl">{counts[type] ?? 0}</span>
                  <span className="mt-2 flex items-center gap-1 text-[15px] font-semibold text-ink">
                    {t(`typePlural.${type}`)}
                    <IconArrowRight className="size-4 opacity-0 transition-[opacity,transform] group-hover:translate-x-0.5 group-hover:opacity-100" />
                  </span>
                </span>
              </Link>
            );
          })}
        </div>
      </section>

      {user && !profile && (
        <section className="container-page mt-10">
          <div className="flex flex-col gap-4 rounded-[24px] border border-brand-200 bg-brand-50 p-6 sm:flex-row sm:items-center sm:justify-between">
            <p className="max-w-xl text-[15px] text-brand-900">{t("home.fillProfile")}</p>
            <Link href="/profile" className="btn-primary shrink-0 rounded-full px-5">{t("home.toProfile")}</Link>
          </div>
        </section>
      )}

      {picked.length > 0 && (
        <section className="container-page mt-16">
          <div className="mb-5 flex items-end justify-between gap-4">
            <h2 className="font-display text-3xl font-semibold tracking-[-0.02em] sm:text-4xl">{t("home.forYou")}</h2>
            <Link href="/catalog?sort=match" className="inline-flex items-center gap-1 text-sm font-semibold text-brand-700 hover:underline">{t("home.browse")} <IconArrowRight className="size-4" /></Link>
          </div>
          <div className="grid gap-3 lg:grid-cols-2">
            {picked.map((o) => <OpportunityCard key={o.id} o={o} locale={locale} match={o.match} />)}
          </div>
        </section>
      )}

      {rest.length > 0 && (
        <section className="container-page mt-16">
          <div className="mb-5 flex items-end justify-between gap-4">
            <h2 className="font-display text-3xl font-semibold tracking-[-0.02em] sm:text-4xl">{t("home.upcoming")}</h2>
            <Link href="/calendar" className="inline-flex items-center gap-1 text-sm font-semibold text-brand-700 hover:underline">{t("home.seeCalendar")} <IconArrowRight className="size-4" /></Link>
          </div>
          <div className="grid gap-3 lg:grid-cols-2">
            {rest.map((o) => <OpportunityCard key={o.id} o={o} locale={locale} />)}
          </div>
        </section>
      )}

      <section className="container-page mt-16 mb-4">
        <div className="relative overflow-hidden rounded-[28px] bg-brand-900 px-6 py-10 text-white sm:px-12 sm:py-14">
          <div className="pointer-events-none absolute -top-24 -right-24 size-80 rounded-full border-[40px] border-white/[0.04]" aria-hidden />
          <div className="relative flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
            <div className="max-w-lg">
              <h2 className="font-display text-3xl font-semibold tracking-[-0.02em] sm:text-5xl">{t("home.telegramTitle")}</h2>
              <p className="mt-3 text-[15px] leading-relaxed text-brand-100/80">{t("home.telegramText")}</p>
            </div>
            {tg && (
              <a href={tg} className="btn h-13 shrink-0 rounded-full bg-accent-400 px-6 text-[15px] text-ink hover:bg-accent-300" target="_blank" rel="noopener noreferrer">
                <TelegramIcon /> {t("nav.openTelegram")}
              </a>
            )}
          </div>
        </div>
      </section>
    </>
  );
}

function TelegramIcon() {
  return (
    <svg aria-hidden viewBox="0 0 24 24" className="h-5 w-5" fill="currentColor">
      <path d="M21.9 4.3 18.7 19.4c-.2 1-.9 1.3-1.8.8l-4.9-3.6-2.4 2.3c-.3.3-.5.5-1 .5l.3-5 9.1-8.2c.4-.4-.1-.6-.6-.2L6.2 13.1l-4.8-1.5c-1-.3-1-1 .2-1.5L20.4 3c.9-.3 1.6.2 1.5 1.3Z" />
    </svg>
  );
}
