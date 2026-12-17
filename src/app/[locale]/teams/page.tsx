import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { answerRequestAction, closePostAction, createPostAction, reportAction, requestAction } from "@/app/actions/teams";
import { Link } from "@/i18n/navigation";
import { getCurrentUser } from "@/lib/auth/session";
import { pageLocale, type SearchParams } from "@/lib/locale";
import { getPublicBySlug, publicTitles } from "@/lib/opportunities";
import { myTeams, teamBoard } from "@/lib/teams";
import { trackerItems } from "@/lib/tracker";
import { tr } from "@/lib/types";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "teams" });
  return { title: t("title"), description: t("lead") };
}

export default async function TeamsPage({ params, searchParams }: { params: Promise<{ locale: string }>; searchParams: SearchParams }) {
  const locale = await pageLocale(params);
  const sp = await searchParams;
  const user = await getCurrentUser();
  const t = await getTranslations("teams");
  const slug = typeof sp.o === "string" ? sp.o : null;
  const [board, mine, focus, saved, all] = await Promise.all([
    teamBoard(locale, user?.id ?? null, slug),
    user ? myTeams(user.id, locale) : null,
    slug ? getPublicBySlug(slug) : null,
    user ? trackerItems(user.id) : [],
    user ? publicTitles() : [],
  ]);
  const options = saved.flatMap((i) => (i.opportunity ? [{ slug: i.opportunity.slug, title: tr(i.opportunity.title, locale) }] : []));
  if (focus && !options.some((o) => o.slug === focus.slug)) options.unshift({ slug: focus.slug, title: tr(focus.title, locale) });
  // Then every other public program, so the form works with an empty tracker too.
  const taken = new Set(options.map((o) => o.slug));
  options.push(...all.filter((o) => !taken.has(o.slug)).map((o) => ({ slug: o.slug, title: tr(o.title, locale) })).sort((a, b) => a.title.localeCompare(b.title, locale)));
  const note = sp.posted ? t("posted") : sp.error ? t("error") : null;
  const chip = "rounded-full bg-stone-100 px-2 py-0.5 text-[12px] font-bold text-stone-600";

  return (
    <div className="container-page py-8 sm:py-14">
      <p className="eyebrow">{t("eyebrow")}</p>
      <h1 className="display-2 mt-3">{t.rich("titleRich", { em: (c) => <em>{c}</em> })}</h1>
      <p className="mt-4 max-w-2xl text-[16px] leading-relaxed text-muted">{t("lead")}</p>
      {note && <p className="mt-4 max-w-xl rounded-[14px] bg-brand-50 px-4 py-2.5 text-[14px] text-ink">{note}</p>}
      {focus && (
        <p className="mt-4 flex flex-wrap gap-3 text-[14px] font-bold">
          <span className="text-ink">{t("for", { title: tr(focus.title, locale) })}</span>
          <Link href="/teams" className="text-brand-700 hover:underline dark:text-brand-300">{t("all")}</Link>
        </p>
      )}

      <div className="mt-8 grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_340px] lg:gap-10">
        <div className="min-w-0 space-y-3">
          {board.length === 0 && <p className="text-muted">{t("empty")}</p>}
          {board.map((p) => (
            <article key={p.id} className="surface space-y-2 p-5">
              <p className="flex flex-wrap items-center gap-2 text-[13px]">
                <span className="rounded-full bg-open-soft px-2 py-0.5 font-bold text-open">{t(`kind_${p.kind}`)}</span>
                <b className="text-ink">{p.role}</b>
                {p.grade && <span className={chip}>{t("grade", { n: p.grade })}</span>}
                {p.city && <span className={chip}>{p.city}</span>}
                {p.online && <span className={chip}>{t("online")}</span>}
              </p>
              <Link href={`/opportunities/${p.opp.slug}`} className="block text-[13px] font-bold text-brand-700 hover:underline dark:text-brand-300">{p.opp.title}</Link>
              <p className="text-[14px] leading-relaxed whitespace-pre-line text-ink">{p.description}</p>
              {user && (p.own ? (
                <p className="text-[13px] font-bold text-muted">{t("own")}</p>
              ) : p.asked ? (
                <p className="text-[13px] font-bold text-open">{t(`asked_${p.asked}`)}</p>
              ) : user.telegram_username ? (
                <form action={requestAction} className="flex flex-wrap gap-2">
                  <input type="hidden" name="post_id" value={p.id} />
                  <input name="message" maxLength={300} placeholder={t("requestPh")} className="input h-10 min-w-0 flex-1" />
                  <button className="btn-primary h-10">{t("request")}</button>
                </form>
              ) : (
                <p className="text-[13px] text-muted">{t("needUsername")}</p>
              ))}
              {user && !p.own && (
                <details className="text-[12px]">
                  <summary className="cursor-pointer font-bold text-stone-400">{t("report")}</summary>
                  <form action={reportAction} className="mt-2 flex gap-2">
                    <input type="hidden" name="target_kind" value="team_post" />
                    <input type="hidden" name="target_id" value={p.id} />
                    <input name="reason" required minLength={3} maxLength={500} placeholder={t("reportPh")} className="input h-9 flex-1" />
                    <button className="btn-secondary h-9 text-[12px]">{t("report")}</button>
                  </form>
                </details>
              )}
            </article>
          ))}
        </div>

        <aside className="space-y-4">
          {!user ? (
            <Link href={`/login?next=/${locale}/teams${slug ? `?o=${slug}` : ""}`} className="btn-primary w-full">{t("newTitle")}</Link>
          ) : !user.telegram_username ? (
            <p className="surface p-5 text-[14px] text-muted">{t("needUsername")}</p>
          ) : options.length > 0 && (
            <form action={createPostAction} className="surface space-y-3 p-5">
              <h2 className="text-[16px] font-extrabold text-ink">{t("newTitle")}</h2>
              <select name="opportunity_slug" defaultValue={focus?.slug} aria-label={t("fOpp")} className="input">
                {options.map((o) => <option key={o.slug} value={o.slug}>{o.title}</option>)}
              </select>
              <select name="kind" aria-label={t("fKind")} className="input">
                <option value="need_team">{t("kind_need_team")}</option>
                <option value="need_member">{t("kind_need_member")}</option>
              </select>
              <input name="role" required minLength={2} maxLength={60} placeholder={t("fRole")} className="input" />
              <div className="grid grid-cols-2 gap-2">
                <input name="grade" type="number" min={5} max={12} defaultValue={user.grade ?? ""} placeholder={t("fGrade")} aria-label={t("fGrade")} className="input" />
                <input name="city" maxLength={60} placeholder={t("fCity")} className="input" />
              </div>
              <label className="flex items-center gap-2 text-[14px] text-ink"><input type="checkbox" name="online" defaultChecked /> {t("fOnline")}</label>
              <textarea name="description" required minLength={10} maxLength={600} rows={4} placeholder={t("fDesc")} className="input" />
              <button className="btn-primary w-full">{t("publish")}</button>
            </form>
          )}

          {mine && mine.posts.length > 0 && (
            <section className="surface space-y-3 p-5">
              <h2 className="text-[16px] font-extrabold text-ink">{t("mine")}</h2>
              {mine.posts.map((p) => (
                <div key={p.id} className="space-y-2 border-t border-stone-900/[0.06] pt-3 text-[13px] first:border-0 first:pt-0">
                  <p className="font-bold text-ink">{p.role} · {p.opp?.title}</p>
                  {p.requests.length === 0 && <p className="text-muted">{t("noRequests")}</p>}
                  {p.requests.map((r) => (
                    <div key={r.id} className="rounded-[12px] bg-card p-2.5">
                      <p className="text-ink">{r.name ?? "—"}{r.grade ? `, ${t("grade", { n: r.grade })}` : ""}</p>
                      {r.message && <p className="text-muted">{r.message}</p>}
                      {r.contact ? <p className="font-bold text-open">{t("contact", { u: r.contact })}</p> : r.status === "pending" ? (
                        <div className="mt-1 flex gap-2">
                          {(["1", "0"] as const).map((a) => (
                            <form key={a} action={answerRequestAction}>
                              <input type="hidden" name="id" value={r.id} /><input type="hidden" name="accept" value={a} />
                              <button className={`${a === "1" ? "btn-primary" : "btn-secondary"} h-8 px-3 text-[12px]`}>{t(a === "1" ? "accept" : "decline")}</button>
                            </form>
                          ))}
                        </div>
                      ) : <p className="text-muted">{t(`asked_${r.status}`)}</p>}
                    </div>
                  ))}
                  {p.status === "open" && (
                    <form action={closePostAction}><input type="hidden" name="id" value={p.id} /><button className="font-bold text-stone-500 hover:underline">{t("close")}</button></form>
                  )}
                </div>
              ))}
            </section>
          )}

          {mine && mine.sent.length > 0 && (
            <section className="surface space-y-2 p-5 text-[13px]">
              <h2 className="text-[16px] font-extrabold text-ink">{t("sent")}</h2>
              {mine.sent.map((r) => (
                <p key={r.id}>
                  <b className="text-ink">{r.role}</b> · {r.opp?.title} · {r.contact ? <b className="text-open">{t("contact", { u: r.contact })}</b> : t(`asked_${r.status}`)}
                </p>
              ))}
            </section>
          )}
        </aside>
      </div>
    </div>
  );
}
