import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { IconArrowRight, IconCalendar, IconChevronRight, IconClock } from "@/components/icons";
import { TypeLabel } from "@/components/ui/ticket";
import { Link } from "@/i18n/navigation";
import { OPPORTUNITY_TYPES } from "@/lib/constants";
import { countryName, INTL_LOCALE, monthName } from "@/lib/format";
import { pageLocale, type SearchParams } from "@/lib/locale";
import { listPublic } from "@/lib/opportunities";
import { todayInTashkent } from "@/lib/schemas/common";
import { alternates } from "@/lib/site";
import { tr, type Locale, type PublicOpportunity } from "@/lib/types";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "calendar" });
  return { title: t("title"), description: t("lead"), alternates: alternates(locale, "/calendar") };
}

function shift(ym: string, delta: number): string {
  const d = new Date(Date.UTC(Number(ym.slice(0, 4)), Number(ym.slice(5, 7)) - 1 + delta, 1));
  return d.toISOString().slice(0, 7);
}

export default async function CalendarPage({ params, searchParams }: { params: Promise<{ locale: string }>; searchParams: SearchParams }) {
  const locale = await pageLocale(params);
  const sp = await searchParams;
  const t = await getTranslations();
  const today = todayInTashkent();
  const raw = Array.isArray(sp.month) ? sp.month[0] : sp.month;
  const ym = raw && /^20\d\d-(0[1-9]|1[0-2])$/.test(raw) ? raw : today.slice(0, 7);
  const year = Number(ym.slice(0, 4));
  const month = Number(ym.slice(5, 7));

  const all = await listPublic({});
  const exact = all
    .filter((o) => o.application_deadline?.startsWith(ym))
    .sort((a, b) => a.application_deadline!.localeCompare(b.application_deadline!));
  // Recurring programmes without a current date that usually close this month.
  const usual = all.filter((o) => !o.application_deadline?.startsWith(ym) && o.deadline_state === "awaiting_next_cycle" && o.typical_deadline_month === month);

  const byDay = new Map<string, PublicOpportunity[]>();
  for (const o of exact) byDay.set(o.application_deadline!, [...(byDay.get(o.application_deadline!) ?? []), o]);

  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const firstWeekday = (new Date(Date.UTC(year, month - 1, 1)).getUTCDay() + 6) % 7; // Monday = 0
  const weekdays = Array.from({ length: 7 }, (_, i) =>
    new Intl.DateTimeFormat(locale === "uz" ? "uz-Latn" : locale, { weekday: "short", timeZone: "UTC" }).format(new Date(Date.UTC(2026, 0, 5 + i))),
  );

  const intl = INTL_LOCALE[locale];
  const dayName = (date: string) => new Intl.DateTimeFormat(intl, { weekday: "short", timeZone: "UTC" }).format(new Date(`${date}T00:00:00Z`));
  const types = (date: string) => [...new Set((byDay.get(date) ?? []).map((o) => o.type))];

  return (
    <div className="relative">
      <div aria-hidden className="pointer-events-none absolute inset-x-0 -top-[72px] bottom-0 overflow-hidden [mask-image:linear-gradient(to_bottom,black_50%,transparent)]">
        <div className="absolute -top-40 -right-40 size-[520px] rounded-full bg-accent-300/25 blur-[120px]" />
      </div>
      <div className="container-page relative py-8 sm:py-14">
        <p className="eyebrow">{t("calendar.eyebrow")}</p>
        <h1 className="display-2 mt-3">{t.rich("calendar.titleRich", { em: (c) => <em>{c}</em> })}</h1>
        <p className="mt-4 max-w-xl text-[16px] leading-relaxed text-muted">{t("calendar.lead")}</p>

        <div className="mt-10 grid items-start gap-6 lg:grid-cols-[440px_minmax(0,1fr)] lg:gap-10">
          {/* month */}
          <div className="surface p-4 sm:p-6 lg:sticky lg:top-24">
            <div className="flex items-center justify-between gap-2">
              <Link href={`/calendar?month=${shift(ym, -1)}`} className="grid size-10 place-items-center rounded-full bg-stone-100 text-ink hover:bg-stone-200" aria-label={t("catalog.prev")}>
                <IconChevronRight className="size-5 rotate-180" />
              </Link>
              <h2 className="text-[22px] font-extrabold tracking-[-0.03em] text-ink capitalize">
                {monthName(month, locale)} <span className="font-display font-medium text-brand-600 dark:text-brand-300 italic">{year}</span>
              </h2>
              <Link href={`/calendar?month=${shift(ym, 1)}`} className="grid size-10 place-items-center rounded-full bg-stone-100 text-ink hover:bg-stone-200" aria-label={t("catalog.next")}>
                <IconChevronRight className="size-5" />
              </Link>
            </div>
            <div className="mt-5 grid grid-cols-7 gap-1 text-center">
              {weekdays.map((w) => <div key={w} className="pb-2 text-[11px] font-bold tracking-[0.08em] text-muted uppercase">{w}</div>)}
              {Array.from({ length: firstWeekday }, (_, i) => <div key={`e${i}`} />)}
              {Array.from({ length: daysInMonth }, (_, i) => {
                const date = `${ym}-${String(i + 1).padStart(2, "0")}`;
                const ts = types(date);
                const isToday = date === today;
                const past = date < today;
                const cls = `relative flex aspect-square flex-col items-center justify-center rounded-[12px] text-[15px] font-bold tabular-nums transition-colors ${
                  isToday ? "bg-brand-700 text-white" : ts.length ? "bg-brand-50 text-ink hover:bg-brand-100" : past ? "text-stone-300" : "text-ink"
                }`;
                const dots = ts.length > 0 && (
                  <span className="absolute bottom-[18%] flex gap-0.5">
                    {ts.slice(0, 3).map((ty) => <span key={ty} className={`size-1.5 rounded-full ${DOT[ty]}`} />)}
                  </span>
                );
                return ts.length ? (
                  <a key={date} href={`#d-${date}`} className={cls}>{i + 1}{dots}</a>
                ) : (
                  <div key={date} className={cls}>{i + 1}</div>
                );
              })}
            </div>
            <ul className="mt-5 flex flex-wrap gap-x-4 gap-y-1.5 border-t border-stone-900/[0.06] pt-4 text-[12px] font-semibold text-muted">
              {OPPORTUNITY_TYPES.map((ty) => (
                <li key={ty} className="inline-flex items-center gap-1.5"><span className={`size-2 rounded-full ${DOT[ty]}`} />{t(`typePlural.${ty}`)}</li>
              ))}
            </ul>
          </div>

          {/* agenda */}
          <div className="min-w-0">
            {exact.length === 0 && (
              <div className="surface grid place-items-center gap-3 p-10 text-center">
                <IconCalendar className="size-10 text-brand-300" />
                <p className="text-[16px] font-semibold text-muted">{t("calendar.empty")}</p>
              </div>
            )}
            <ol className="space-y-6">
              {[...byDay.entries()].map(([date, items]) => (
                <li key={date} id={`d-${date}`} className={`grid scroll-mt-28 grid-cols-[64px_minmax(0,1fr)] gap-4 ${date < today ? "opacity-55" : ""}`}>
                  <div className="pt-2 text-center">
                    <span className={`block text-[40px] leading-none font-extrabold tracking-[-0.05em] tabular-nums ${date === today ? "text-accent-500" : "text-brand-700 dark:text-brand-300"}`}>{Number(date.slice(8))}</span>
                    <span className="mt-1 block text-[12px] font-bold text-muted uppercase">{dayName(date)}</span>
                  </div>
                  <ul className="space-y-2">
                    {items.map((o) => <Row key={o.id} o={o} locale={locale} />)}
                  </ul>
                </li>
              ))}
            </ol>

            {usual.length > 0 && (
              <section className="mt-10 rounded-[24px] border-2 border-dashed border-stone-900/10 p-5 sm:p-6">
                <h3 className="flex items-center gap-2 text-[15px] font-extrabold text-ink">
                  <IconClock className="size-[18px] text-accent-500" /> {t("calendar.usually")}
                </h3>
                <ul className="mt-4 space-y-2">
                  {usual.map((o) => <Row key={o.id} o={o} locale={locale} />)}
                </ul>
              </section>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

const DOT: Record<string, string> = {
  olympiad: "bg-olympiad",
  contest_grant: "bg-contest",
  summer_program: "bg-summer",
  scholarship: "bg-scholarship",
};

async function Row({ o, locale }: { o: PublicOpportunity; locale: Locale }) {
  const t = await getTranslations();
  return (
    <li>
      <Link
        href={`/opportunities/${o.slug}`}
        className="group flex items-center gap-4 rounded-[18px] bg-surface py-3.5 pr-4 pl-3 shadow-[0_1px_2px_rgb(15_31_25/0.04),0_10px_30px_-20px_rgb(15_31_25/0.25)] transition-transform hover:-translate-y-0.5"
      >
        <span className={`w-1 self-stretch rounded-full ${DOT[o.type]}`} />
        <span className="min-w-0 flex-1">
          <TypeLabel type={o.type} label={t(`type.${o.type}`)} />
          <span className="mt-0.5 block truncate text-[15px] font-bold text-ink">{tr(o.title, locale)}</span>
          <span className="block truncate text-[13px] text-muted">{[o.organizer, o.country ? countryName(o.country, locale) : null].filter(Boolean).join(" · ")}</span>
        </span>
        <IconArrowRight className="size-5 shrink-0 text-stone-300 transition-colors group-hover:text-brand-700" />
      </Link>
    </li>
  );
}
