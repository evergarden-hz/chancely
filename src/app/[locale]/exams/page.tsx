import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { examPlan } from "@/app/actions/exams";
import { IconBell, IconCalendar, IconCheck, IconChevronDown, IconExternal } from "@/components/icons";
import { Link } from "@/i18n/navigation";
import { getCurrentUser } from "@/lib/auth/session";
import { examsFor, type ExamCard } from "@/lib/exams-view";
import { pageLocale } from "@/lib/locale";
import { todayInTashkent } from "@/lib/schemas/common";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "exams" });
  return { title: t("title"), description: t("lead") };
}

export default async function ExamsPage({ params }: { params: Promise<{ locale: string }> }) {
  const locale = await pageLocale(params);
  const user = await getCurrentUser();
  const t = await getTranslations("exams");
  const view = await examsFor(user?.id ?? null, locale);
  const needed = view.cards.filter((c) => c.need);

  return (
    <div className="relative overflow-x-clip">
      <div aria-hidden className="pointer-events-none absolute inset-x-0 -top-[72px] bottom-0 overflow-hidden [mask-image:linear-gradient(to_bottom,black_50%,transparent)]">
        <div className="absolute -top-40 -right-40 size-[520px] rounded-full bg-brand-200/40 blur-[120px]" />
      </div>
      <div className="container-page relative py-8 sm:py-14">
        <p className="eyebrow">{t("eyebrow")}</p>
        <h1 className="display-2 mt-3">{t.rich("titleRich", { em: (c) => <em>{c}</em> })}</h1>
        <p className="mt-4 max-w-xl text-[16px] leading-relaxed text-muted">{t("lead")}</p>

        <section className="surface mt-8 p-5 sm:p-6">
          <h2 className="text-[17px] font-extrabold text-ink">{t("summaryTitle")}</h2>
          {!user ? (
            <p className="mt-2 text-[14px] text-muted">
              {t("summaryLogin")}{" "}
              <Link href={`/login?next=/${locale}/exams`} className="font-bold text-brand-700 hover:underline dark:text-brand-300">{(await getTranslations("nav"))("login")}</Link>
            </p>
          ) : needed.length === 0 && view.other.length === 0 ? (
            <p className="mt-2 text-[14px] text-muted">{t("summaryEmpty")}</p>
          ) : (
            <ul className="mt-3 grid gap-2 sm:grid-cols-2">
              {needed.map((c) => <NeedLine key={c.test} c={c} total={view.applications} />)}
            </ul>
          )}
          {user && view.other.length > 0 && (
            <p className="mt-3 text-[13px] text-muted">{t("otherTests", { list: view.other.map((o) => `${o.name}${o.min !== null ? ` ${t("minScore", { min: o.min })}` : ""}`).join(", ") })}</p>
          )}
        </section>

        <div className="mt-8 grid gap-5 lg:grid-cols-2">
          {view.cards.map((c) => <Card key={c.test} c={c} signedIn={!!user} locale={locale} />)}
        </div>

        <p className="mt-6 flex max-w-xl gap-2 rounded-[18px] bg-accent-100 px-4 py-3 text-[13px] leading-snug text-accent-600">
          <IconBell className="mt-0.5 size-4 shrink-0" /> {t("remindHint")}
        </p>
      </div>
    </div>
  );
}

async function NeedLine({ c, total }: { c: ExamCard; total: number }) {
  const t = await getTranslations("exams");
  const n = c.need!;
  return (
    <li className="rounded-[16px] bg-card p-3.5 ring-1 ring-stone-900/[0.05]">
      <p className="flex flex-wrap items-center gap-2 text-[15px] font-extrabold text-ink">
        {c.name}{n.min !== null && <span className="text-muted">{t("minScore", { min: n.min })}</span>}
        <span className={`ml-auto rounded-full px-2 py-0.5 text-[12px] font-bold ${n.enough ? "bg-open-soft text-open" : "bg-urgent-soft text-urgent"}`}>
          {n.enough ? t("enough") : n.best === null ? t("noScore") : t("notEnough")}
        </span>
      </p>
      <p className="mt-1 text-[13px] text-muted">
        {t("needIn", { n: n.apps, apps: total })}
        {n.deadline && ` · ${t("nearest", { date: n.deadline })}`}
        {n.best !== null && ` · ${t("yourBest", { score: n.best })}`}
      </p>
      {!n.enough && n.suggest && <p className="mt-1 text-[13px] font-semibold text-brand-700 dark:text-brand-300">{t("suggest", { date: n.suggest.dateText })}</p>}
    </li>
  );
}

async function Card({ c, signedIn, locale }: { c: ExamCard; signedIn: boolean; locale: string }) {
  const t = await getTranslations("exams");
  return (
    <section id={c.test} className="surface flex flex-col p-5 sm:p-6">
      <div className="flex items-start justify-between gap-3">
        <h2 className="text-[20px] font-extrabold text-ink">{c.name}</h2>
        <a href={c.bookingUrl} target="_blank" rel="noreferrer" className="btn-secondary h-10 shrink-0 rounded-[12px] px-3 text-[13px]">
          {t("book")} <IconExternal className="size-3.5" />
        </a>
      </div>
      <p className="mt-2 text-[14px] leading-relaxed text-muted">{c.note}</p>

      {c.schedule === "sessions" ? (
        <ul className="mt-4 space-y-1.5">
          {c.sessions.slice(0, 6).map((s) => (
            <li key={s.id} className={`flex flex-wrap items-baseline gap-x-2 rounded-[12px] px-3 py-2 text-[14px] ${c.plan?.session_id === s.id ? "bg-brand-50 ring-1 ring-brand-200 dark:ring-brand-700" : "bg-card"}`}>
              <IconCalendar className="size-4 self-center text-stone-400" />
              <b className="text-ink">{s.dateText}</b>
              <span className={`text-[13px] ${s.soon ? "font-bold text-urgent" : "text-muted"}`}>{s.registration}</span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-4 rounded-[12px] bg-card px-3 py-2 text-[14px] text-muted">{t(c.schedule === "on_demand" ? "onDemand" : "annual")}</p>
      )}

      <div className="mt-4 flex-1" />
      {signedIn ? <PlanBox c={c} /> : (
        <Link href={`/login?next=/${locale}/exams%23${c.test}`} className="text-[13px] font-bold text-brand-700 hover:underline dark:text-brand-300">{t("loginToPlan")}</Link>
      )}
      <p className="mt-3 text-[12px] text-stone-400">
        {t("source")}: <a href={c.source} target="_blank" rel="noreferrer" className="underline hover:text-stone-600">{new URL(c.source).hostname}</a> · {t("checked", { date: c.verified })}
      </p>
    </section>
  );
}

async function PlanBox({ c }: { c: ExamCard }) {
  const t = await getTranslations("exams");
  const test = <input type="hidden" name="test" value={c.test} />;
  const picker = (
    <form action={examPlan} className="flex flex-wrap items-center gap-2">
      <input type="hidden" name="action" value="plan" />
      {test}
      <select name="pick" defaultValue={c.plan?.session_id ? `s:${c.plan.session_id}` : c.plan?.own_date ? "own" : ""} aria-label={t("pickSession")} className="input h-10 w-auto">
        <option value="">{t("pickNone")}</option>
        {c.sessions.map((s) => <option key={s.id} value={`s:${s.id}`}>{s.dateText}</option>)}
        {c.schedule === "on_demand" && <option value="own">{t("pickOwn")}</option>}
      </select>
      {c.schedule === "on_demand" && <input type="date" name="own_date" min={todayInTashkent()} defaultValue={c.plan?.own_date ?? ""} aria-label={t("pickOwn")} className="input h-10 w-auto" />}
      <button className="btn-primary h-10 rounded-[12px] px-4 text-[13px]">{c.plan ? t("save") : t("willTake")}</button>
    </form>
  );
  if (!c.plan) return <div className="rounded-[16px] border-2 border-dashed border-stone-900/[0.08] p-3">{picker}</div>;
  return (
    <div className="rounded-[16px] bg-brand-50 p-3.5">
      <p className="flex flex-wrap items-center gap-2 text-[14px] font-bold text-ink">
        {c.plan.dateText ? t("myPlan", { date: c.plan.dateText }) : t("myPlanNoDate")}
        {c.plan.registered && <span className="inline-flex items-center gap-1 rounded-full bg-open-soft px-2 py-0.5 text-[12px] text-open"><IconCheck className="size-3.5" /> {t("registeredYes")}</span>}
      </p>
      <div className="mt-2 flex flex-wrap items-center gap-2">
        <form action={examPlan}>
          <input type="hidden" name="action" value="registered" />
          {test}
          <input type="hidden" name="registered" value={c.plan.registered ? "0" : "1"} />
          <label className="inline-flex cursor-pointer items-center gap-2 text-[13px] font-semibold text-ink">
            <button className={`grid size-6 place-items-center rounded-md border-2 ${c.plan.registered ? "border-open bg-open text-white" : "border-stone-300 text-transparent hover:border-open"}`} aria-label={t("registered")}>
              <IconCheck className="size-3.5" />
            </button>
            {t("registered")}
          </label>
        </form>
      </div>
      <details className="group mt-2">
        <summary className="inline-flex cursor-pointer list-none items-center gap-1 text-[12px] font-bold text-stone-500 [&::-webkit-details-marker]:hidden">
          {t("change")} <IconChevronDown className="size-3.5 transition-transform group-open:rotate-180" />
        </summary>
        <div className="mt-2 space-y-2">
          {picker}
          <form action={examPlan}>
            <input type="hidden" name="action" value="remove" />
            {test}
            <button className="text-[13px] font-bold text-red-700 hover:underline dark:text-red-400">{t("remove")}</button>
          </form>
        </div>
      </details>
    </div>
  );
}
