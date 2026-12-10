import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { toggleRemind, toggleSaved, updateTrackerItem } from "@/app/actions/tracker";
import { DeadlineLine, TypeChip } from "@/components/OpportunityBits";
import { Link } from "@/i18n/navigation";
import { requireUser } from "@/lib/auth/guard";
import { APPLICATION_STATUSES } from "@/lib/constants";
import { pageLocale } from "@/lib/locale";
import { byDeadline } from "@/lib/opportunities";
import { trackerItems, type TrackerItem } from "@/lib/tracker";
import { tr, type Locale } from "@/lib/types";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "tracker" });
  return { title: t("title"), robots: { index: false } };
}

const COLUMN_STYLE: Record<string, string> = {
  interested: "border-t-slate-400",
  preparing: "border-t-amber-400",
  submitted: "border-t-brand-500",
  result_received: "border-t-emerald-500",
};

export default async function TrackerPage({ params }: { params: Promise<{ locale: string }> }) {
  const locale = await pageLocale(params);
  const user = await requireUser(`/${locale}/tracker`);
  const t = await getTranslations();
  const items = await trackerItems(user.id);

  return (
    <div className="container-page py-6 sm:py-8">
      <h1 className="h1">{t("tracker.title")}</h1>
      <p className="mt-1 text-sm text-slate-600">{t("tracker.lead")}</p>

      {items.length === 0 ? (
        <div className="card mt-6 p-8 text-center">
          <p className="text-slate-600">{t("tracker.empty")}</p>
          <Link href="/catalog" className="btn-primary mt-4">{t("home.browse")}</Link>
        </div>
      ) : (
        <div className="mt-6 grid gap-4 lg:grid-cols-4">
          {APPLICATION_STATUSES.map((status) => {
            const col = items
              .filter((i) => i.status === status)
              .sort((a, b) => (a.opportunity && b.opportunity ? byDeadline(a.opportunity, b.opportunity) : 0));
            return (
              <section key={status} className={`rounded-2xl border-t-4 bg-slate-100/70 p-3 ${COLUMN_STYLE[status]}`}>
                <h2 className="mb-3 flex items-center justify-between text-sm font-semibold">
                  {t(`status.${status}`)} <span className="chip bg-white text-slate-600">{col.length}</span>
                </h2>
                <ul className="space-y-3">
                  {col.map((i) => <Item key={i.id} item={i} locale={locale} />)}
                </ul>
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}

async function Item({ item, locale }: { item: TrackerItem; locale: Locale }) {
  const t = await getTranslations();
  const o = item.opportunity;
  const hiddenId = <input type="hidden" name="opportunity_id" value={item.opportunity_id} />;
  return (
    <li className="card space-y-3 p-3">
      {o ? (
        <>
          <div className="flex items-center gap-1.5"><TypeChip type={o.type} /></div>
          <Link href={`/opportunities/${o.slug}`} className="block text-sm font-semibold hover:text-brand-700">{tr(o.title, locale)}</Link>
          <DeadlineLine o={o} locale={locale} compact />
        </>
      ) : (
        <p className="text-sm text-slate-500">—</p>
      )}

      <details>
        <summary className="cursor-pointer text-xs font-medium text-brand-700">{t("tracker.update")}</summary>
        <form action={updateTrackerItem} className="mt-2 space-y-2">
          {hiddenId}
          <select name="status" defaultValue={item.status} className="input" aria-label={t("catalog.sort")}>
            {APPLICATION_STATUSES.map((s) => <option key={s} value={s}>{t(`status.${s}`)}</option>)}
          </select>
          <input name="result" defaultValue={item.result ?? ""} maxLength={500} placeholder={t("tracker.resultPh")} aria-label={t("tracker.result")} className="input" />
          <textarea name="notes" defaultValue={item.notes ?? ""} maxLength={5000} rows={2} placeholder={t("tracker.notes")} aria-label={t("tracker.notes")} className="input" />
          <button className="btn-primary w-full">{t("profile.save")}</button>
        </form>
      </details>
      {item.result && <p className="text-xs text-slate-600"><span className="font-medium">{t("tracker.result")}:</span> {item.result}</p>}

      <div className="flex flex-wrap gap-2 border-t border-slate-100 pt-2 text-xs">
        <form action={toggleRemind}>
          {hiddenId}
          <button className={`rounded-lg px-2 py-1 ${item.remind ? "bg-amber-100 text-amber-900" : "bg-slate-100 text-slate-600"}`} aria-pressed={item.remind}>
            🔔 {item.remind ? t("opp.reminding") : t("opp.remind")}
          </button>
        </form>
        {item.status === "result_received" && (
          <Link href={`/portfolio?from=${item.opportunity_id}`} className="rounded-lg bg-emerald-50 px-2 py-1 text-emerald-800">+ {t("tracker.toPortfolio")}</Link>
        )}
        <form action={toggleSaved} className="ml-auto">
          {hiddenId}
          <button className="rounded-lg px-2 py-1 text-slate-500 hover:bg-red-50 hover:text-red-700">{t("tracker.remove")}</button>
        </form>
      </div>
    </li>
  );
}
