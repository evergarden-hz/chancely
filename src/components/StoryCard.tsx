import { getTranslations } from "next-intl/server";
import { askAction } from "@/app/actions/stories";
import { Link } from "@/i18n/navigation";
import type { PublicStory } from "@/lib/stories";

/** One published story; `back` is where the "ask the author" form returns to (signed-in only). */
export async function StoryCard({ s, opp, back }: { s: PublicStory; opp?: { slug: string; title: string }; back: string | null }) {
  const t = await getTranslations("stories");
  const part = (label: string, text: string | null) =>
    text && (
      <div>
        <p className="text-[12px] font-bold tracking-[0.04em] text-stone-500 uppercase">{label}</p>
        <p className="mt-0.5 text-[14px] leading-relaxed whitespace-pre-line text-ink">{text}</p>
      </div>
    );
  return (
    <article className="surface space-y-3 p-5">
      <p className="flex flex-wrap items-center gap-2 text-[13px]">
        <span className="rounded-full bg-open-soft px-2 py-0.5 font-bold text-open">{t(`outcome_${s.outcome}`)} · {s.year}</span>
        <span className="font-semibold text-muted">{s.name ?? t("anonymous")}</span>
        {opp && <Link href={`/opportunities/${opp.slug}`} className="font-bold text-brand-700 hover:underline dark:text-brand-300">{opp.title}</Link>}
      </p>
      {part(t("scores"), s.scores)}
      {part(t("essay"), s.essay)}
      {part(t("mistakes"), s.mistakes)}
      {part(t("advice"), s.advice)}
      {s.qa.length > 0 && (
        <div className="space-y-2 border-t border-stone-900/[0.06] pt-3">
          <p className="text-[12px] font-bold tracking-[0.04em] text-stone-500 uppercase">{t("qa")}</p>
          {s.qa.map((q, i) => (
            <div key={i} className="text-[14px]"><p className="font-bold text-ink">— {q.question}</p><p className="mt-0.5 whitespace-pre-line text-muted">{q.answer}</p></div>
          ))}
        </div>
      )}
      {back && (
        <details className="border-t border-stone-900/[0.06] pt-3">
          <summary className="cursor-pointer text-[13px] font-bold text-brand-700 dark:text-brand-300">{t("ask")}</summary>
          <form action={askAction} className="mt-2 space-y-2">
            <input type="hidden" name="story_id" value={s.id} />
            <input type="hidden" name="back" value={back} />
            <textarea name="question" required minLength={10} maxLength={500} rows={3} placeholder={t("askPh")} className="input w-full" />
            <button className="btn-secondary h-10">{t("askSend")}</button>
          </form>
        </details>
      )}
    </article>
  );
}
