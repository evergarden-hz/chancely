import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";
import { CopyField } from "@/components/CopyButton";
import { IconArrowRight, IconCheck, IconCircle, IconClock, IconExternal, IconGlobe } from "@/components/icons";
import { Link } from "@/i18n/navigation";
import { requireUser } from "@/lib/auth/guard";
import { pageLocale } from "@/lib/locale";
import { getPublicBySlug } from "@/lib/opportunities";
import type { ItemStatus } from "@/lib/prepare";
import { prepareView } from "@/lib/prepare-view";
import { tr } from "@/lib/types";

type Params = Promise<{ locale: string; slug: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "prepare" });
  return { title: t("title"), robots: { index: false } };
}

const TONE: Record<ItemStatus, string> = {
  ok: "bg-open-soft text-open",
  manual: "bg-stone-100 text-stone-600",
  optional: "bg-stone-100 text-stone-600",
  partial: "bg-contest-soft text-contest",
  missing: "bg-urgent-soft text-urgent",
  low: "bg-urgent-soft text-urgent",
  expired: "bg-urgent-soft text-urgent",
  over: "bg-contest-soft text-contest",
};

export default async function PreparePage({ params }: { params: Params }) {
  const locale = await pageLocale(params);
  const { slug } = await params;
  const o = await getPublicBySlug(slug);
  if (!o) notFound();
  const user = await requireUser(`/${locale}/opportunities/${slug}/prepare`);
  const t = await getTranslations();
  const v = await prepareView(user.id, o, locale);
  const pct = v.total ? Math.round((v.done / v.total) * 100) : 0;
  const fixHref = (fix: NonNullable<NonNullable<typeof v.rows>[number]["fix"]>) => (fix === "portfolio" ? "/portfolio" : `/apply-profile#${fix}`);

  return (
    <div className="relative overflow-x-clip">
      <div aria-hidden className="pointer-events-none absolute inset-x-0 -top-[72px] bottom-0 overflow-hidden [mask-image:linear-gradient(to_bottom,black_50%,transparent)]">
        <div className="absolute -top-40 -right-40 size-[520px] rounded-full bg-brand-200/40 blur-[120px]" />
      </div>
      <div className="container-page relative py-10 sm:py-14">
        <Link href={`/opportunities/${o.slug}`} className="inline-flex items-center gap-1.5 text-[13px] font-bold text-muted hover:text-ink">
          <IconArrowRight className="size-4 rotate-180" /> {tr(o.title, locale)}
        </Link>
        <p className="eyebrow mt-6">{t("prepare.title")}</p>
        <h1 className="display-2 mt-3">{t.rich("prepare.titleRich", { em: (c) => <em>{c}</em> })}</h1>
        <p className="mt-4 max-w-2xl text-[16px] text-muted">{t("prepare.lead")}</p>

        <div className="mt-8 grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
          <div className="min-w-0 space-y-6">
            <section className="surface p-6 sm:p-8">
              <div className="flex flex-wrap items-end justify-between gap-3">
                <h2 className="text-[22px] font-extrabold tracking-[-0.03em] text-ink">{t("prepare.requirements")}</h2>
                {v.rows && <p className="text-[14px] font-bold text-muted tabular-nums">{t("prepare.ready", { done: v.done, total: v.total })}</p>}
              </div>
              {v.rows ? (
                <>
                  <div className="mt-3 h-2 overflow-hidden rounded-full bg-stone-100">
                    <div className="h-full rounded-full bg-brand-500" style={{ width: `${pct}%` }} />
                  </div>
                  <ul className="mt-5 divide-y divide-stone-900/[0.06]">
                    {v.rows.map((r, i) => (
                      <li key={i} className="flex gap-3 py-3.5">
                        <span className={`mt-0.5 grid size-7 shrink-0 place-items-center rounded-full ${TONE[r.status]}`}>
                          {r.status === "ok" ? <IconCheck className="size-4" /> : r.status === "manual" || r.status === "optional" ? <IconCircle className="size-3.5" /> : <IconClock className="size-4" />}
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="text-[15px] font-semibold text-ink">{r.title}</p>
                          {r.detail && <p className="mt-0.5 text-[13px] text-muted">{r.detail}</p>}
                        </div>
                        <div className="flex shrink-0 flex-col items-end gap-1.5">
                          <span className={`chip font-bold ${TONE[r.status]}`}>{t(`prepStatus.${r.status}`)}</span>
                          {r.fix && (
                            <Link href={fixHref(r.fix)} className="text-[13px] font-bold text-brand-700 dark:text-brand-300 hover:underline">
                              {t("prepare.fix")}
                            </Link>
                          )}
                        </div>
                      </li>
                    ))}
                  </ul>
                  {v.notes && (
                    <div className="mt-4 rounded-[16px] bg-accent-100 p-4">
                      <p className="text-[13px] font-extrabold text-accent-600">{t("prepare.notes")}</p>
                      <p className="mt-1 text-[14px] leading-relaxed text-ink">{v.notes}</p>
                    </div>
                  )}
                  <div className="mt-4 space-y-1.5 text-[13px] text-muted">
                    {v.checkedOn && <p>{t("prepare.checked", { date: v.checkedOn })}</p>}
                    {v.sources.map((s) => (
                      <a key={s} href={s} target="_blank" rel="noopener noreferrer nofollow" className="flex items-center gap-1.5 font-semibold text-brand-700 dark:text-brand-300 hover:underline">
                        <IconGlobe className="size-3.5 shrink-0" /> <span className="truncate">{s.replace(/^https?:\/\//, "")}</span>
                      </a>
                    ))}
                  </div>
                </>
              ) : (
                <p className="mt-3 text-[15px] text-muted">{t("prepare.noRequirements")}</p>
              )}
            </section>

            <section className="surface p-6 sm:p-8">
              <h2 className="text-[22px] font-extrabold tracking-[-0.03em] text-ink">{t("prepare.achievements")}</h2>
              {v.achievements.length ? (
                <ul className="mt-3 flex flex-wrap gap-2">
                  {v.achievements.map((a, i) => <li key={i} className="chip bg-stone-100 py-1.5 text-[13px] font-semibold text-ink">{a}</li>)}
                </ul>
              ) : (
                <p className="mt-2 text-[14px] text-muted">{t("applicant.achievementsText", { n: 0 })}</p>
              )}
              <Link href="/portfolio" className="btn-secondary mt-4">{t("prepare.pdf")} <IconArrowRight className="size-4" /></Link>
            </section>
          </div>

          <aside className="space-y-4 lg:sticky lg:top-24 lg:self-start">
            <section className="surface p-5">
              <h2 className="text-[18px] font-extrabold tracking-[-0.02em] text-ink">{t("prepare.fields")}</h2>
              <p className="mt-1 text-[13px] text-muted">{t("prepare.fieldsHint")}</p>
              <div className="mt-3 grid grid-cols-[minmax(0,1fr)] gap-2">
                {v.fields.map(([label, value], i) => <CopyField key={i} label={label} value={value} />)}
              </div>
              <Link href="/apply-profile" className="mt-3 inline-block text-[13px] font-bold text-brand-700 dark:text-brand-300 hover:underline">{t("prepare.fix")} →</Link>
            </section>
            <a href={o.application_url ?? o.official_url} target="_blank" rel="noopener noreferrer" className="btn-primary h-12 w-full rounded-[14px] text-[15px]">
              {t("prepare.goApply")} <IconExternal className="size-4" />
            </a>
          </aside>
        </div>
      </div>
    </div>
  );
}
