import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { OpportunityCard } from "@/components/OpportunityCard";
import { TYPE_ICON } from "@/components/icons";
import { Link } from "@/i18n/navigation";
import { getCurrentUser } from "@/lib/auth/session";
import { OPPORTUNITY_TYPES } from "@/lib/constants";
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
  const [counts, upcoming, all] = await Promise.all([countsByType(), upcomingDeadlines(6), profile ? listPublic({}) : Promise.resolve([])]);
  const picked = profile ? rankOpportunities(all, profile).slice(0, 6) : [];
  const tg = telegramBotLink();

  return (
    <>
      {sp.forbidden && (
        <div className="container-page mt-4">
          <p className="rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-900">{t("errors.forbidden")}</p>
        </div>
      )}
      <section className="border-b border-stone-200/70">
        <div className="container-page py-10 sm:py-16">
          <h1 className="max-w-2xl font-display text-4xl leading-[1.05] font-semibold tracking-[-0.02em] text-ink sm:text-6xl">{t("home.title")}</h1>
          <p className="mt-4 max-w-2xl text-base text-stone-700 sm:text-lg">{t("home.lead")}</p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link href="/catalog" className="btn-primary px-5 py-3 text-base">{t("home.browse")}</Link>
            {tg && (
              <a href={tg} className="btn-secondary px-5 py-3 text-base" target="_blank" rel="noopener noreferrer">
                <TelegramIcon /> {t("nav.openTelegram")}
              </a>
            )}
          </div>
          <ul className="mt-8 grid gap-2 text-sm text-stone-700 sm:grid-cols-3">
            {(["how1", "how2", "how3"] as const).map((k) => (
              <li key={k} className="flex items-center gap-2"><span className="size-1.5 shrink-0 rounded-full bg-accent-500" aria-hidden />{t(`home.${k}`)}</li>
            ))}
          </ul>
        </div>
      </section>

      <section className="container-page mt-8">
        <h2 className="h2 mb-3">{t("home.categories")}</h2>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {OPPORTUNITY_TYPES.map((type) => (
            <Link key={type} href={`/catalog?type=${type}`} className="card flex items-center gap-3 p-4 hover:shadow-md">
              {(() => {
                const Icon = TYPE_ICON[type];
                return <span className={`grid size-11 shrink-0 place-items-center rounded-xl ${TYPE_TONE[type]}`}><Icon className="size-6" /></span>;
              })()}
              <span>
                <span className="block text-sm font-semibold sm:text-base">{t(`typePlural.${type}`)}</span>
                <span className="text-xs text-stone-500">{t("home.count", { count: counts[type] })}</span>
              </span>
            </Link>
          ))}
        </div>
      </section>

      {user && !profile && (
        <section className="container-page mt-8">
          <div className="card flex flex-col gap-3 border-brand-200 bg-brand-50 p-5 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm text-stone-800">{t("home.fillProfile")}</p>
            <Link href="/profile" className="btn-primary shrink-0">{t("home.toProfile")}</Link>
          </div>
        </section>
      )}

      {picked.length > 0 && (
        <section className="container-page mt-10">
          <div className="mb-3 flex items-end justify-between gap-4">
            <h2 className="h2">{t("home.forYou")}</h2>
            <Link href="/catalog?sort=match" className="text-sm font-medium text-brand-700 hover:underline">{t("home.browse")} →</Link>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {picked.map((o) => <OpportunityCard key={o.id} o={o} locale={locale} match={o.match} />)}
          </div>
        </section>
      )}

      <section className="container-page mt-10">
        <div className="mb-3 flex items-end justify-between gap-4">
          <h2 className="h2">{t("home.upcoming")}</h2>
          <Link href="/calendar" className="text-sm font-medium text-brand-700 hover:underline">{t("home.seeCalendar")} →</Link>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {upcoming.map((o) => <OpportunityCard key={o.id} o={o} locale={locale} />)}
        </div>
      </section>

      <section className="container-page mt-10">
        <div className="card flex flex-col gap-4 border-brand-900 bg-brand-900 p-6 text-white sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="h2">{t("home.telegramTitle")}</h2>
            <p className="mt-1 text-sm text-brand-100/80">{t("home.telegramText")}</p>
          </div>
          {tg && (
            <a href={tg} className="btn shrink-0 bg-white text-stone-900 hover:bg-stone-100" target="_blank" rel="noopener noreferrer">
              <TelegramIcon /> {t("nav.openTelegram")}
            </a>
          )}
        </div>
      </section>
    </>
  );
}

function TelegramIcon() {
  return (
    <svg aria-hidden viewBox="0 0 24 24" className="h-5 w-5" fill="#229ED9">
      <path d="M21.9 4.3 18.7 19.4c-.2 1-.9 1.3-1.8.8l-4.9-3.6-2.4 2.3c-.3.3-.5.5-1 .5l.3-5 9.1-8.2c.4-.4-.1-.6-.6-.2L6.2 13.1l-4.8-1.5c-1-.3-1-1 .2-1.5L20.4 3c.9-.3 1.6.2 1.5 1.3Z" />
    </svg>
  );
}
