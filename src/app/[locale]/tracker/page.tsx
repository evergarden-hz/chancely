import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { toggleRemind, toggleSaved, updateTrackerItem } from "@/app/actions/tracker";
import { IconArrowRight, IconBell, IconBellOff, IconChevronDown, IconChevronRight, IconPlus, IconStar, IconTrash } from "@/components/icons";
import { TypeLabel } from "@/components/ui/ticket";
import { Link } from "@/i18n/navigation";
import { requireUser } from "@/lib/auth/guard";
import { APPLICATION_OUTCOMES, APPLICATION_STATUSES } from "@/lib/constants";
import { deadlineSummary } from "@/lib/deadline";
import { formatDate } from "@/lib/format";
import { pageLocale } from "@/lib/locale";
import type { T } from "@/lib/translator";
import { byDeadline } from "@/lib/opportunities";
import { planProgressOf, syncPlanFor } from "@/lib/plan-view";
import { trackerItems, type TrackerItem } from "@/lib/tracker";
import { tr, type Locale } from "@/lib/types";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "tracker" });
  return { title: t("title"), robots: { index: false } };
}

const COLUMN: Record<string, { dot: string; num: string }> = {
  interested: { dot: "bg-stone-400", num: "text-stone-500" },
  preparing: { dot: "bg-accent-400", num: "text-accent-600" },
  submitted: { dot: "bg-brand-500", num: "text-brand-700 dark:text-brand-300" },
  result_received: { dot: "bg-open", num: "text-open" },
};

export default async function TrackerPage({ params }: { params: Promise<{ locale: string }> }) {
  const locale = await pageLocale(params);
  const user = await requireUser(`/${locale}/tracker`);
  const t = await getTranslations();
  await syncPlanFor(user.id);
  const [items, progress] = await Promise.all([trackerItems(user.id), planProgressOf(user.id)]);
  const count = (s: string) => items.filter((i) => i.status === s).length;

  return (
    <div className="relative">
      <div aria-hidden className="pointer-events-none absolute inset-x-0 -top-[72px] bottom-0 overflow-hidden [mask-image:linear-gradient(to_bottom,black_50%,transparent)]">
        <div className="absolute -top-40 -left-40 size-[520px] rounded-full bg-brand-200/40 blur-[120px]" />
      </div>
      <div className="container-page relative py-8 sm:py-14">
        <p className="eyebrow">{t("tracker.eyebrow")}</p>
        <h1 className="display-2 mt-3">{t.rich("tracker.titleRich", { em: (c) => <em>{c}</em> })}</h1>
        <p className="mt-4 max-w-xl text-[16px] leading-relaxed text-muted">{t("tracker.lead")}</p>

        {items.length === 0 ? (
          <div className="surface mt-10 grid place-items-center gap-4 p-10 text-center sm:p-14">
            <span className="grid size-16 place-items-center rounded-full bg-brand-50 text-brand-700 dark:text-brand-300"><IconStar className="size-8" /></span>
            <p className="max-w-md text-[16px] text-muted">{t("tracker.empty")}</p>
            <Link href="/catalog" className="btn-primary h-12 rounded-[14px] px-6">{t("home.browse")} <IconArrowRight className="size-4" /></Link>
          </div>
        ) : (
          <>
            {/* journey */}
            <ol className="mt-10 grid grid-cols-2 gap-2 sm:grid-cols-4">
              {APPLICATION_STATUSES.map((status, i) => (
                <li key={status} className="relative rounded-[20px] bg-surface px-5 py-4 shadow-[0_1px_2px_rgb(15_31_25/0.04),0_10px_30px_-20px_rgb(15_31_25/0.2)]">
                  <span className="text-[12px] font-bold text-muted">0{i + 1}</span>
                  <span className={`block text-[40px] leading-none font-extrabold tracking-[-0.05em] tabular-nums ${COLUMN[status]!.num}`}>{count(status)}</span>
                  <span className="mt-1 block text-[14px] font-bold text-ink">{t(`status.${status}`)}</span>
                  {i < 3 && <IconChevronRight className="absolute top-1/2 -right-[13px] z-[1] hidden size-6 -translate-y-1/2 rounded-full bg-paper p-1 text-stone-400 sm:block" />}
                </li>
              ))}
            </ol>

            <div className="mt-8 grid items-start gap-4 lg:grid-cols-4">
              {APPLICATION_STATUSES.map((status) => {
                const col = items
                  .filter((i) => i.status === status)
                  .sort((a, b) => (a.opportunity && b.opportunity ? byDeadline(a.opportunity, b.opportunity) : 0));
                return (
                  <section key={status} className="rounded-[24px] bg-stone-900/[0.03] p-2.5">
                    <h2 className="flex items-center gap-2 px-2 pt-1 pb-3 text-[14px] font-extrabold text-ink">
                      <span className={`size-2 rounded-full ${COLUMN[status]!.dot}`} />
                      {t(`status.${status}`)}
                      <span className="ml-auto rounded-full bg-surface px-2 py-0.5 text-[12px] text-muted tabular-nums">{col.length}</span>
                    </h2>
                    {col.length === 0 ? (
                      <p className="rounded-[16px] border-2 border-dashed border-stone-900/[0.07] px-3 py-6 text-center text-[13px] text-stone-400">{t("tracker.columnEmpty")}</p>
                    ) : (
                      <ul className="space-y-2">
                        {col.map((i) => <Item key={i.id} item={i} locale={locale} plan={progress.get(i.id)} />)}
                      </ul>
                    )}
                  </section>
                );
              })}
            </div>
          </>
        )}
      </div>
    </div>
  );
}

async function Item({ item, locale, plan }: { item: TrackerItem; locale: Locale; plan?: [number, number] }) {
  const t = await getTranslations();
  const o = item.opportunity;
  const d = o ? deadlineSummary(o, t as unknown as T, locale) : null;
  const hiddenId = <input type="hidden" name="opportunity_id" value={item.opportunity_id} />;
  return (
    <li className="rounded-[18px] bg-surface p-3.5 shadow-[0_1px_2px_rgb(15_31_25/0.04),0_10px_24px_-18px_rgb(15_31_25/0.25)]">
      {o && d ? (
        <div className="flex gap-3">
          <span className={`flex w-12 shrink-0 flex-col items-center justify-center rounded-[12px] py-2 text-center ${STUB[d.stub.tone]}`}>
            <span className="text-[20px] leading-none font-extrabold tracking-[-0.04em] tabular-nums">{d.stub.value}</span>
            <span className="mt-1 text-[9px] leading-tight font-semibold">{d.stub.unit}</span>
          </span>
          <div className="min-w-0">
            <TypeLabel type={o.type} label={t(`type.${o.type}`)} />
            <Link href={`/opportunities/${o.slug}`} className="mt-0.5 line-clamp-2 block text-[14px] leading-snug font-bold text-ink hover:text-brand-700 dark:hover:text-brand-300">{tr(o.title, locale)}</Link>
          </div>
        </div>
      ) : (
        <p className="text-sm text-stone-500">—</p>
      )}

      {(item.outcome || item.submitted_on || item.interview_on || item.results_on) && (
        <div className="mt-3 flex flex-wrap gap-1.5 text-[11px] font-bold">
          {item.outcome && <span className={`rounded-full px-2 py-0.5 ${OUTCOME[item.outcome]}`}>{t(`outcome.${item.outcome}`)}</span>}
          {item.submitted_on && <span className="rounded-full bg-stone-100 px-2 py-0.5 text-stone-600">{t("tracker.submittedChip", { date: formatDate(item.submitted_on, locale) })}</span>}
          {item.interview_on && !item.outcome && <span className="rounded-full bg-accent-100 px-2 py-0.5 text-accent-600">{t("tracker.interviewChip", { date: formatDate(item.interview_on, locale) })}</span>}
          {item.results_on && !item.outcome && <span className="rounded-full bg-brand-50 px-2 py-0.5 text-brand-700 dark:text-brand-300">{t("tracker.resultsChip", { date: formatDate(item.results_on, locale) })}</span>}
        </div>
      )}

      {plan && (item.status === "interested" || item.status === "preparing") && (
        <Link href="/plan" className="mt-3 flex items-center gap-2 text-[12px] font-bold text-brand-700 dark:text-brand-300">
          <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-stone-100">
            <span className="block h-full rounded-full bg-open" style={{ width: `${Math.round((plan[0] / plan[1]) * 100)}%` }} />
          </span>
          {t("plan.progress", { done: plan[0], total: plan[1] })}
        </Link>
      )}

      {item.result && (
        <p className="mt-3 rounded-[10px] bg-open-soft px-2.5 py-1.5 text-[12px] text-open"><span className="font-bold">{t("tracker.result")}:</span> {item.result}</p>
      )}

      <details className="group mt-3">
        <summary className="flex cursor-pointer list-none items-center gap-1 text-[12px] font-bold text-brand-700 dark:text-brand-300 [&::-webkit-details-marker]:hidden">
          {t("tracker.update")} <IconChevronDown className="size-3.5 transition-transform group-open:rotate-180" />
        </summary>
        <form action={updateTrackerItem} className="mt-2 space-y-2">
          {hiddenId}
          <select name="status" defaultValue={item.status} className="input" aria-label={t("tracker.status")}>
            {APPLICATION_STATUSES.map((s) => <option key={s} value={s}>{t(`status.${s}`)}</option>)}
          </select>
          <div className="grid grid-cols-[minmax(0,1fr)] gap-2">
            {(["submitted_on", "interview_on", "results_on"] as const).map((k) => (
              <label key={k} className="block text-[12px] font-bold text-muted">
                {t(`tracker.${DATE_LABEL[k]}`)}
                <input type="date" name={k} defaultValue={item[k] ?? ""} className="input mt-1" />
              </label>
            ))}
            <label className="block text-[12px] font-bold text-muted">
              {t("tracker.outcome")}
              <select name="outcome" defaultValue={item.outcome ?? ""} className="input mt-1">
                <option value="">{t("tracker.outcomeNone")}</option>
                {APPLICATION_OUTCOMES.map((o) => <option key={o} value={o}>{t(`outcome.${o}`)}</option>)}
              </select>
            </label>
            <p className="text-[11px] leading-snug text-muted">{t("tracker.datesHint")}</p>
          </div>
          <input name="result" defaultValue={item.result ?? ""} maxLength={500} placeholder={t("tracker.resultPh")} aria-label={t("tracker.result")} className="input" />
          <textarea name="notes" defaultValue={item.notes ?? ""} maxLength={5000} rows={2} placeholder={t("tracker.notes")} aria-label={t("tracker.notes")} className="input" />
          <button className="btn-primary w-full">{t("profile.save")}</button>
        </form>
      </details>

      <div className="mt-3 flex flex-wrap items-center gap-1.5 border-t border-stone-900/[0.06] pt-3 text-[12px] font-bold">
        <form action={toggleRemind}>
          {hiddenId}
          <button className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 ${item.remind ? "bg-accent-100 text-accent-600" : "bg-stone-100 text-stone-500"}`} aria-pressed={item.remind}>
            {item.remind ? <IconBell className="size-3.5" /> : <IconBellOff className="size-3.5" />}
            {item.remind ? t("opp.reminding") : t("opp.remind")}
          </button>
        </form>
        {(item.status === "result_received" || item.outcome === "accepted") && (
          <Link href={`/portfolio?from=${item.opportunity_id}`} className="inline-flex items-center gap-1 rounded-full bg-open-soft px-2.5 py-1 text-open">
            <IconPlus className="size-3.5" /> {t("tracker.toPortfolio")}
          </Link>
        )}
        <form action={toggleSaved} className="ml-auto">
          {hiddenId}
          <button className="grid size-7 place-items-center rounded-full text-stone-400 hover:bg-red-50 hover:text-red-700" aria-label={t("tracker.remove")} title={t("tracker.remove")}>
            <IconTrash className="size-4" />
          </button>
        </form>
      </div>
    </li>
  );
}

const DATE_LABEL = { submitted_on: "submittedOn", interview_on: "interviewOn", results_on: "resultsOn" } as const;

const OUTCOME: Record<string, string> = {
  accepted: "bg-open-soft text-open",
  waitlisted: "bg-accent-100 text-accent-600",
  rejected: "bg-stone-100 text-stone-600",
};

const STUB: Record<string, string> = {
  urgent: "bg-urgent-soft text-urgent",
  open: "bg-open-soft text-open",
  muted: "bg-stone-100 text-stone-500",
};
