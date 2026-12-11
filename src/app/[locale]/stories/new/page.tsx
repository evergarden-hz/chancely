import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { submitStoryAction } from "@/app/actions/stories";
import { requireUser } from "@/lib/auth/guard";
import { pageLocale, type SearchParams } from "@/lib/locale";
import { getPublicBySlug } from "@/lib/opportunities";
import { trackerItems } from "@/lib/tracker";
import { tr } from "@/lib/types";

export const metadata: Metadata = { robots: { index: false } };

export default async function NewStoryPage({ params, searchParams }: { params: Promise<{ locale: string }>; searchParams: SearchParams }) {
  const locale = await pageLocale(params);
  const user = await requireUser(`/${locale}/stories/new`);
  const t = await getTranslations("stories");
  const sp = await searchParams;
  const items = (await trackerItems(user.id)).flatMap((i) => (i.opportunity ? [{ slug: i.opportunity.slug, title: tr(i.opportunity.title, locale) }] : []));
  const pre = typeof sp.o === "string" ? await getPublicBySlug(sp.o) : null;
  if (pre && !items.some((i) => i.slug === pre.slug)) items.unshift({ slug: pre.slug, title: tr(pre.title, locale) });
  const year = new Date().getFullYear();
  const label = "block text-[13px] font-bold text-muted";

  return (
    <div className="container-page max-w-2xl py-8 sm:py-14">
      <h1 className="h1">{t("formTitle")}</h1>
      <p className="mt-2 text-[14px] text-muted">{t("formLead")}</p>
      <form action={submitStoryAction} className="surface mt-6 space-y-4 p-5 sm:p-6">
        <label className={label}>{t("fOpp")}
          <select name="opportunity_slug" required defaultValue={pre?.slug} className="input mt-1">
            {items.map((i) => <option key={i.slug} value={i.slug}>{i.title}</option>)}
          </select>
        </label>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className={label}>{t("fOutcome")}
            <select name="outcome" className="input mt-1">
              {(["admitted", "won", "participated"] as const).map((o) => <option key={o} value={o}>{t(`outcome_${o}`)}</option>)}
            </select>
          </label>
          <label className={label}>{t("fYear")}<input type="number" name="year" required min={2000} max={year} defaultValue={year} className="input mt-1" /></label>
        </div>
        <label className={label}>{t("fScores")}<input name="scores" maxLength={300} placeholder={t("fScoresPh")} className="input mt-1" /></label>
        <label className={label}>{t("fEssay")}<textarea name="essay" maxLength={1500} rows={3} className="input mt-1" /></label>
        <label className={label}>{t("fMistakes")}<textarea name="mistakes" maxLength={1500} rows={3} className="input mt-1" /></label>
        <label className={label}>{t("fAdvice")}<textarea name="advice" required minLength={20} maxLength={2000} rows={4} className="input mt-1" /></label>
        <label className="flex items-center gap-2 text-[14px] font-semibold text-ink"><input type="checkbox" name="show_name" /> {t("fShowName")}</label>
        <label className={label}>{t("fName")}<input name="display_name" maxLength={60} defaultValue={user.first_name ?? ""} className="input mt-1" /></label>
        <label className="flex items-start gap-2 text-[14px] text-ink"><input type="checkbox" name="consent" required className="mt-1" /> {t("fConsent")}</label>
        <button className="btn-primary w-full" disabled={!items.length}>{t("send")}</button>
      </form>
    </div>
  );
}
