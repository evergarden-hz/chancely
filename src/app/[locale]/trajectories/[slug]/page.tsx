import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";
import { enrollTrajectory } from "@/app/actions/trajectories";
import { IconCalendar, IconCheck, IconSparkle } from "@/components/icons";
import { Link } from "@/i18n/navigation";
import { getCurrentUser } from "@/lib/auth/session";
import { pageLocale } from "@/lib/locale";
import { trajectoryFor } from "@/lib/trajectories-view";
import type { Locale } from "@/lib/types";

type Params = Promise<{ locale: string; slug: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { locale, slug } = await params;
  const v = await trajectoryFor(slug, locale as Locale, null);
  return v ? { title: v.title, description: v.summary } : {};
}

export default async function TrajectoryPage({ params }: { params: Params }) {
  const locale = await pageLocale(params);
  const { slug } = await params;
  const user = await getCurrentUser();
  const v = await trajectoryFor(slug, locale, user);
  if (!v) notFound();
  const t = await getTranslations("trajectories");

  return (
    <div className="container-page py-8 sm:py-14">
      <Link href="/trajectories" className="text-[13px] font-bold text-brand-700 hover:underline dark:text-brand-300">← {t("back")}</Link>
      <h1 className="display-2 mt-3">{v.title}</h1>
      <p className="mt-4 max-w-2xl text-[16px] leading-relaxed text-muted">{v.summary}</p>
      {v.variesByYear && <p className="mt-3 max-w-2xl rounded-[14px] bg-accent-100 px-4 py-2.5 text-[13px] text-accent-600">{t("varies")}</p>}

      <div className="mt-8 grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_300px] lg:gap-10">
        <ol className="space-y-5">
          {v.terms.map((term) => (
            <li key={term.term} className={term.past ? "opacity-55" : ""}>
              <h2 className="mb-2 flex items-center gap-2 text-[15px] font-extrabold text-ink">
                {t(`t${term.term}`)}
                {term.current && user?.grade != null && <span className="rounded-full bg-brand-600 px-2 py-0.5 text-[11px] text-white">{t("now")}</span>}
                {term.past && <span className="text-[12px] text-muted">· {t("past")}</span>}
              </h2>
              <ul className="space-y-2">
                {term.steps.map((s, i) => (
                  <li key={i} className="flex gap-3 rounded-[16px] bg-surface p-3.5 shadow-[0_1px_2px_rgb(15_31_25/0.04),0_10px_24px_-18px_rgb(15_31_25/0.25)]">
                    <span className="mt-0.5 grid size-7 shrink-0 place-items-center rounded-full bg-brand-50 text-brand-700 dark:text-brand-300">
                      {s.kind === "note" ? <IconSparkle className="size-4" /> : <IconCalendar className="size-4" />}
                    </span>
                    <div className="min-w-0 flex-1 text-[15px]">
                      {s.href ? <Link href={s.href} className="font-bold text-ink hover:underline">{s.title}</Link> : <p className="text-ink">{s.title}</p>}
                      {(s.detail || s.saved) && (
                        <p className="mt-0.5 flex flex-wrap gap-2 text-[12px] text-muted">
                          {s.detail}
                          {s.saved && <span className="inline-flex items-center gap-1 font-bold text-open"><IconCheck className="size-3.5" /> {t("saved")}</span>}
                        </p>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ol>

        <aside className="surface space-y-3 p-5 lg:sticky lg:top-24">
          {!user ? (
            <Link href={`/login?next=/${locale}/trajectories/${v.slug}`} className="btn-primary w-full">{t("loginToAdd")}</Link>
          ) : v.enrolled ? (
            <>
              <p className="flex items-center gap-2 font-bold text-open"><IconCheck className="size-5" /> {t("added")}</p>
              <form action={enrollTrajectory}>
                <input type="hidden" name="slug" value={v.slug} />
                <input type="hidden" name="on" value="0" />
                <button className="text-[13px] font-bold text-stone-500 hover:underline">{t("leave")}</button>
              </form>
            </>
          ) : v.finished ? (
            <p className="text-[14px] text-muted">{t("finished")}</p>
          ) : (
            <form action={enrollTrajectory} className="space-y-2">
              <input type="hidden" name="slug" value={v.slug} />
              <input type="hidden" name="on" value="1" />
              <button className="btn-primary w-full">{t("add")}</button>
            </form>
          )}
          <p className="text-[13px] leading-snug text-muted">{t("addHint")}</p>
          {user && user.grade == null && <Link href="/profile" className="block text-[13px] font-bold text-brand-700 hover:underline dark:text-brand-300">{t("gradeHint")}</Link>}
        </aside>
      </div>
    </div>
  );
}
