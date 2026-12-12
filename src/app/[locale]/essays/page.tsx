import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { ProNote } from "@/components/ProNote";
import { Link } from "@/i18n/navigation";
import { getCurrentUser } from "@/lib/auth/session";
import { pageLocale } from "@/lib/locale";
import { isPro } from "@/lib/pro";
import { winnerEssays } from "@/lib/pro-store";
import { telegramBotLink } from "@/lib/site";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "pro" });
  return { title: t("title") };
}

/** GoChance Pro: essays of admitted students. Free readers see a preview, Pro the text and the analysis. */
export default async function EssaysPage({ params }: { params: Promise<{ locale: string }> }) {
  await pageLocale(params);
  const t = await getTranslations("pro");
  const user = await getCurrentUser();
  const essays = await winnerEssays(isPro(user));
  const proUrl = telegramBotLink("pro");

  return (
    <div className="container-page py-8 sm:py-14">
      <p className="eyebrow">GoChance Pro</p>
      <h1 className="display-2 mt-3">{t("title")}</h1>
      <p className="mt-4 max-w-xl text-[16px] leading-relaxed text-muted">{t("lead")}</p>

      {essays.length === 0 ? (
        <p className="surface mt-10 p-10 text-center text-[16px] text-muted">{t("empty")}</p>
      ) : (
        <ul className="mt-10 max-w-3xl space-y-6">
          {essays.map((e) => (
            <li key={e.id} className="surface p-5 sm:p-7">
              <h2 className="text-[18px] font-extrabold text-ink">
                {e.opportunity ? <Link href={`/opportunities/${e.opportunity.slug}`} className="hover:underline">{e.program}</Link> : e.program}
                {e.year ? <span className="ml-2 text-[14px] font-semibold text-muted">{e.year}</span> : null}
              </h2>
              {e.author_note && <p className="mt-1 text-[13px] text-muted">{e.author_note}</p>}
              {e.prompt && <p className="mt-4 text-[14px] text-ink"><b>{t("prompt")}:</b> {e.prompt}</p>}
              <div className="mt-4 text-[15px] leading-relaxed whitespace-pre-line text-ink">{e.body}</div>
              {e.locked ? (
                <ProNote url={proUrl} text={t("readFull")} />
              ) : (
                e.analysis && (
                  <div className="mt-5 rounded-[14px] bg-brand-50 p-4">
                    <h3 className="text-[14px] font-extrabold text-brand-700 dark:text-brand-300">{t("analysis")}</h3>
                    <p className="mt-2 text-[14px] leading-relaxed whitespace-pre-line text-ink">{e.analysis}</p>
                  </div>
                )
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
