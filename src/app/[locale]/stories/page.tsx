import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { answerAction, deleteStoryAction } from "@/app/actions/stories";
import { StoryCard } from "@/components/StoryCard";
import { Link } from "@/i18n/navigation";
import { getCurrentUser } from "@/lib/auth/session";
import { pageLocale, type SearchParams } from "@/lib/locale";
import { allStories, myStories } from "@/lib/stories";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "stories" });
  return { title: t("title"), description: t("lead") };
}

export default async function StoriesPage({ params, searchParams }: { params: Promise<{ locale: string }>; searchParams: SearchParams }) {
  const locale = await pageLocale(params);
  const sp = await searchParams;
  const user = await getCurrentUser();
  const t = await getTranslations("stories");
  const [stories, mine] = await Promise.all([allStories(locale), user ? myStories(user.id, locale) : []]);
  const note = sp.sent ? t("sent") : sp.error ? t("error") : sp.asked === "1" ? t("asked") : null;

  return (
    <div className="container-page py-8 sm:py-14">
      <p className="eyebrow">{t("eyebrow")}</p>
      <h1 className="display-2 mt-3">{t.rich("titleRich", { em: (c) => <em>{c}</em> })}</h1>
      <p className="mt-4 max-w-xl text-[16px] leading-relaxed text-muted">{t("lead")}</p>
      <Link href={user ? "/stories/new" : `/login?next=/${locale}/stories/new`} className="btn-primary mt-5 inline-flex">{t("share")}</Link>
      {note && <p className="mt-4 max-w-xl rounded-[14px] bg-brand-50 px-4 py-2.5 text-[14px] text-ink">{note}</p>}

      {mine.length > 0 && (
        <section className="mt-8 max-w-3xl">
          <h2 className="text-[17px] font-extrabold text-ink">{t("mine")}</h2>
          <ul className="mt-3 space-y-2">
            {mine.map((m) => (
              <li key={m.id} className="surface p-4 text-[14px]">
                <p className="flex flex-wrap items-center gap-2">
                  <b className="text-ink">{m.opp?.title ?? "—"}</b>
                  <span className="rounded-full bg-stone-100 px-2 py-0.5 text-[12px] font-bold text-stone-600">{t(`status_${m.status}`)}</span>
                  <form action={deleteStoryAction} className="ml-auto"><input type="hidden" name="id" value={m.id} /><button className="text-[12px] font-bold text-red-700 hover:underline dark:text-red-400">{t("delete")}</button></form>
                </p>
                {m.review_note && <p className="mt-1 text-[13px] text-muted">{m.review_note}</p>}
                {m.questions.length > 0 && (
                  <div className="mt-3 space-y-3">
                    <p className="text-[12px] font-bold text-stone-500 uppercase">{t("questionsForYou")}</p>
                    {m.questions.map((q) => (
                      <form key={q.id} action={answerAction} className="space-y-2">
                        <p className="font-semibold text-ink">— {q.question}</p>
                        <input type="hidden" name="id" value={q.id} />
                        <textarea name="answer" required maxLength={1500} rows={3} className="input w-full" />
                        <button className="btn-secondary h-9 text-[13px]">{t("answer")}</button>
                      </form>
                    ))}
                  </div>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="mt-8 grid max-w-3xl gap-4">
        {stories.length === 0 ? <p className="text-muted">{t("empty")}</p> : stories.map((s) => <StoryCard key={s.id} s={s} opp={s.opp} back={user ? `/${locale}/stories` : null} />)}
      </div>
    </div>
  );
}
