import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { TypeChip } from "@/components/OpportunityBits";
import { Link } from "@/i18n/navigation";
import { formatDate, monthName } from "@/lib/format";
import { pageLocale, type SearchParams } from "@/lib/locale";
import { listPublic } from "@/lib/opportunities";
import { todayInTashkent } from "@/lib/schemas/common";
import { alternates } from "@/lib/site";
import { tr, type PublicOpportunity } from "@/lib/types";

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

  return (
    <div className="container-page py-6 sm:py-8">
      <h1 className="h1">{t("calendar.title")}</h1>
      <p className="mt-1 text-slate-600">{t("calendar.lead")}</p>

      <div className="mt-6 flex items-center justify-between gap-2">
        <Link href={`/calendar?month=${shift(ym, -1)}`} className="btn-secondary" aria-label="previous month">←</Link>
        <h2 className="h2 text-center">{monthName(month, locale)} {year}</h2>
        <Link href={`/calendar?month=${shift(ym, 1)}`} className="btn-secondary" aria-label="next month">→</Link>
      </div>

      <div className="card mt-4 grid grid-cols-7 gap-px overflow-hidden bg-slate-200 p-0 text-center text-xs sm:text-sm">
        {weekdays.map((w) => <div key={w} className="bg-slate-50 py-2 font-medium text-slate-500">{w}</div>)}
        {Array.from({ length: firstWeekday }, (_, i) => <div key={`e${i}`} className="bg-white" />)}
        {Array.from({ length: daysInMonth }, (_, i) => {
          const date = `${ym}-${String(i + 1).padStart(2, "0")}`;
          const n = byDay.get(date)?.length ?? 0;
          const isToday = date === today;
          return (
            <div key={date} className={`min-h-12 bg-white p-1 sm:min-h-16 ${isToday ? "ring-2 ring-brand-500 ring-inset" : ""}`}>
              <div className={`text-left ${date < today ? "text-slate-400" : ""}`}>{i + 1}</div>
              {n > 0 && (
                <a href={`#d-${date}`} className="mt-1 inline-flex h-6 min-w-6 items-center justify-center rounded-full bg-brand-600 px-1.5 text-xs font-semibold text-white">
                  {n}
                </a>
              )}
            </div>
          );
        })}
      </div>

      <div className="mt-8 space-y-6">
        {exact.length === 0 && <p className="card p-6 text-center text-slate-600">{t("calendar.empty")}</p>}
        {[...byDay.entries()].map(([date, items]) => (
          <section key={date} id={`d-${date}`} className="scroll-mt-20">
            <h3 className={`mb-2 text-sm font-semibold ${date < today ? "text-slate-400" : "text-slate-800"}`}>{formatDate(date, locale)}</h3>
            <ul className="space-y-2">
              {items.map((o) => <Row key={o.id} o={o} locale={locale} />)}
            </ul>
          </section>
        ))}

        {usual.length > 0 && (
          <section>
            <h3 className="mb-2 text-sm font-semibold text-slate-600">{t("calendar.usually")}</h3>
            <ul className="space-y-2">
              {usual.map((o) => <Row key={o.id} o={o} locale={locale} />)}
            </ul>
          </section>
        )}
      </div>
    </div>
  );
}

async function Row({ o, locale }: { o: PublicOpportunity; locale: "uz" | "ru" | "en" }) {
  return (
    <li>
      <Link href={`/opportunities/${o.slug}`} className="card flex items-center gap-3 p-3 hover:shadow-md">
        <TypeChip type={o.type} />
        <span className="flex-1 text-sm font-medium">{tr(o.title, locale)}</span>
        <span aria-hidden className="text-slate-400">›</span>
      </Link>
    </li>
  );
}
