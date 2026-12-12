import type { Metadata } from "next";
import { ProNote } from "@/components/ProNote";
import { FREE_PLAN_LIMIT } from "@/lib/pro";
import { getTranslations } from "next-intl/server";
import { planStep } from "@/app/actions/plan";
import { IconArrowRight, IconBell, IconCalendar, IconCheck, IconChevronDown, IconPlus, IconTrash } from "@/components/icons";
import { Link } from "@/i18n/navigation";
import { requireUser } from "@/lib/auth/guard";
import { pageLocale } from "@/lib/locale";
import { planFor, type PlanRow } from "@/lib/plan-view";
import { todayInTashkent } from "@/lib/schemas/common";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "plan" });
  return { title: t("title"), robots: { index: false } };
}

const BUCKETS = ["overdue", "thisWeek", "nextWeek", "later"] as const;

export default async function PlanPage({ params }: { params: Promise<{ locale: string }> }) {
  const locale = await pageLocale(params);
  const user = await requireUser(`/${locale}/plan`);
  const t = await getTranslations("plan");
  const plan = await planFor(user.id, locale);

  return (
    <div className="relative overflow-x-clip">
      <div aria-hidden className="pointer-events-none absolute inset-x-0 -top-[72px] bottom-0 overflow-hidden [mask-image:linear-gradient(to_bottom,black_50%,transparent)]">
        <div className="absolute -top-40 -left-40 size-[520px] rounded-full bg-brand-200/40 blur-[120px]" />
      </div>
      <div className="container-page relative py-8 sm:py-14">
        <p className="eyebrow">{t("eyebrow")}</p>
        <h1 className="display-2 mt-3">{t.rich("titleRich", { em: (c) => <em>{c}</em> })}</h1>
        <p className="mt-4 max-w-xl text-[16px] leading-relaxed text-muted">{t("lead")}</p>
        {plan.hidden > 0 && <div className="max-w-xl"><ProNote url={plan.proUrl} text={(await getTranslations("pro"))("planLimit", { n: FREE_PLAN_LIMIT, hidden: plan.hidden })} /></div>}

        {plan.rows.length === 0 ? (
          <div className="surface mt-10 grid place-items-center gap-4 p-10 text-center sm:p-14">
            <span className="grid size-16 place-items-center rounded-full bg-brand-50 text-brand-700 dark:text-brand-300"><IconCalendar className="size-8" /></span>
            <p className="max-w-md text-[16px] text-muted">{t("empty")}</p>
            <Link href="/catalog" className="btn-primary h-12 rounded-[14px] px-6">{(await getTranslations("home"))("browse")} <IconArrowRight className="size-4" /></Link>
          </div>
        ) : (
          <div className="mt-10 grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_320px] lg:gap-10">
            <div className="min-w-0 space-y-6">
              {BUCKETS.map((b) => {
                const rows = plan.rows.filter((r) => r.bucket === b && (!r.done || b !== "overdue"));
                if (b === "overdue" && !rows.length) return null;
                return (
                  <section key={b}>
                    <h2 className={`mb-2 flex items-center gap-2 text-[15px] font-extrabold ${b === "overdue" ? "text-urgent" : "text-ink"}`}>
                      {t(b)} <span className="rounded-full bg-surface px-2 py-0.5 text-[12px] text-muted tabular-nums">{rows.filter((r) => !r.done).length}</span>
                    </h2>
                    {rows.length === 0 ? (
                      <p className="rounded-[16px] border-2 border-dashed border-stone-900/[0.07] px-4 py-5 text-center text-[13px] text-stone-400">{t("nothing")}</p>
                    ) : (
                      <ul className="space-y-2">{rows.map((r) => <Step key={r.id} r={r} overdue={b === "overdue"} />)}</ul>
                    )}
                  </section>
                );
              })}
            </div>

            <aside className="space-y-3 lg:sticky lg:top-24">
              <form action={planStep} className="surface space-y-2 p-5">
                <input type="hidden" name="action" value="add" />
                <h2 className="text-[15px] font-extrabold text-ink">{t("addTitle")}</h2>
                <input name="title" required maxLength={200} placeholder={t("addPh")} aria-label={t("addTitle")} className="input" />
                <label className="block text-[12px] font-bold text-muted">
                  {t("addFor")}
                  <select name="saved_id" className="input mt-1">
                    {plan.applications.map((a) => <option key={a.id} value={a.id}>{a.title}</option>)}
                  </select>
                </label>
                <label className="block text-[12px] font-bold text-muted">
                  {t("addDate")}
                  <input type="date" name="due_on" required defaultValue={todayInTashkent()} className="input mt-1" />
                </label>
                <button className="btn-primary w-full"><IconPlus className="size-4" /> {t("add")}</button>
              </form>
              <p className="flex gap-2 rounded-[18px] bg-accent-100 px-4 py-3 text-[13px] leading-snug text-accent-600">
                <IconBell className="mt-0.5 size-4 shrink-0" /> {t("remindHint")}
              </p>
            </aside>
          </div>
        )}
      </div>
    </div>
  );
}

async function Step({ r, overdue }: { r: PlanRow; overdue: boolean }) {
  const t = await getTranslations("plan");
  const id = <input type="hidden" name="id" value={r.id} />;
  return (
    <li className={`flex gap-3 rounded-[18px] bg-surface p-3.5 shadow-[0_1px_2px_rgb(15_31_25/0.04),0_10px_24px_-18px_rgb(15_31_25/0.25)] ${r.done ? "opacity-60" : ""}`}>
      <form action={planStep}>
        <input type="hidden" name="action" value="done" />
        {id}
        <input type="hidden" name="done" value={r.done ? "0" : "1"} />
        <button
          className={`grid size-7 shrink-0 place-items-center rounded-full border-2 ${r.done ? "border-open bg-open text-white" : "border-stone-300 text-transparent hover:border-open hover:text-open"}`}
          aria-label={r.done ? t("undo") : t("markDone")}
          title={r.done ? t("undo") : t("markDone")}
        >
          <IconCheck className="size-4" />
        </button>
      </form>
      <div className="min-w-0 flex-1">
        <p className={`text-[15px] leading-snug font-bold text-ink ${r.done ? "line-through" : ""}`}>{r.title}</p>
        <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[12px] text-muted">
          <span className={`rounded-full px-2 py-0.5 font-bold ${overdue ? "bg-urgent-soft text-urgent" : "bg-stone-100 text-stone-600"}`}>{t("due", { date: r.dueText })}</span>
          <Link href={`/opportunities/${r.opportunity.slug}/prepare`} className="font-semibold text-brand-700 hover:underline dark:text-brand-300">{r.opportunity.title}</Link>
          <span>· {t("deadline", { date: r.opportunity.deadline })}</span>
        </p>
        {!r.done && (
          <details className="group mt-2">
            <summary className="inline-flex cursor-pointer list-none items-center gap-1 text-[12px] font-bold text-stone-500 [&::-webkit-details-marker]:hidden">
              {t("changeDate")} <IconChevronDown className="size-3.5 transition-transform group-open:rotate-180" />
            </summary>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <form action={planStep} className="flex items-center gap-2">
                <input type="hidden" name="action" value="move" />
                {id}
                <input type="date" name="due_on" required defaultValue={r.due} aria-label={t("changeDate")} className="input h-10 w-auto" />
                <button className="btn-secondary h-10 rounded-[12px] px-3 text-[13px]">{t("save")}</button>
              </form>
              {r.custom && (
                <form action={planStep}>
                  <input type="hidden" name="action" value="delete" />
                  {id}
                  <button className="inline-flex h-10 items-center gap-1 rounded-[12px] px-3 text-[13px] font-bold text-red-700 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950"><IconTrash className="size-4" /> {t("delete")}</button>
                </form>
              )}
            </div>
          </details>
        )}
      </div>
    </li>
  );
}
