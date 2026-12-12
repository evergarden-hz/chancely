import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { redirect } from "next/navigation";
import { devLogin } from "@/app/actions/auth";
import { IconBell, IconCompass, IconStar } from "@/components/icons";
import { EmailAuthForm } from "@/components/EmailAuthForm";
import { GoogleButton } from "@/components/GoogleButton";
import { TelegramLogin } from "@/components/TelegramLogin";
import { devLoginEnabled } from "@/lib/auth/dev";
import { getCurrentUser } from "@/lib/auth/session";
import { pageLocale, type SearchParams } from "@/lib/locale";
import { botId, botUsername, safeReturnPath, telegramBotLink } from "@/lib/site";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "login" });
  return { title: t("title"), robots: { index: false } };
}

export default async function LoginPage({ params, searchParams }: { params: Promise<{ locale: string }>; searchParams: SearchParams }) {
  const locale = await pageLocale(params);
  const sp = await searchParams;
  const t = await getTranslations("login");
  const next = safeReturnPath(typeof sp.next === "string" ? sp.next : undefined);
  if (await getCurrentUser()) redirect(next === "/" ? `/${locale}` : next);
  const bot = botUsername();
  const botLogin = telegramBotLink("login");
  const LINK_ERRORS = ["linkExpired", "linked_elsewhere", "already_linked", "telegram_taken"];
  const error = typeof sp.error === "string" ? sp.error : null;
  const errorText = !error ? null : error === "rate" ? t("tooMany") : error === "expired" ? t("expired") : LINK_ERRORS.includes(error) ? t(`err_${error}`) : t("failed");
  const googleHref = `/api/auth/google/${locale}${next !== "/" ? `?next=${encodeURIComponent(next)}` : ""}`;

  return (
    <div className="relative">
      <div aria-hidden className="pointer-events-none absolute inset-x-0 -top-[72px] bottom-0 overflow-hidden [mask-image:linear-gradient(to_bottom,black_50%,transparent)]">
        <div className="absolute -top-40 -left-40 size-[520px] rounded-full bg-brand-200/40 blur-[120px]" />
      </div>
      <div className="container-page relative max-w-5xl py-10 sm:py-16">
        <div className="grid overflow-hidden rounded-[32px] bg-surface shadow-[0_1px_2px_rgb(15_31_25/0.04),0_30px_60px_-30px_rgb(15_31_25/0.25)] md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
          <div className="relative overflow-hidden bg-gradient-to-br from-brand-600 to-brand-900 p-7 text-white sm:p-10">
            <div aria-hidden className="pointer-events-none absolute -right-16 -bottom-20 size-64 rounded-full bg-accent-400/30 blur-3xl" />
            <p className="relative text-[11px] font-extrabold tracking-[0.14em] text-white/60 uppercase">{t("eyebrow")}</p>
            <h1 className="relative mt-3 text-[34px] leading-[1.05] font-extrabold tracking-[-0.04em] sm:text-[44px] [&_em]:font-display [&_em]:font-medium [&_em]:text-accent-300 [&_em]:italic">
              {t.rich("headline", { em: (c) => <em>{c}</em> })}
            </h1>
            <ul className="relative mt-8 space-y-3">
              {([["site", IconCompass], ["bot", IconBell], ["app", IconStar]] as const).map(([k, Icon]) => (
                <li key={k} className="flex items-center gap-3 rounded-[16px] bg-white/[0.08] px-4 py-3 ring-1 ring-white/10">
                  <span className="grid size-9 shrink-0 place-items-center rounded-full bg-white/15"><Icon className="size-[18px]" /></span>
                  <span className="text-[14px] font-semibold">{t(`place_${k}`)}</span>
                </li>
              ))}
            </ul>
          </div>
          <div className="flex flex-col justify-center p-7 text-center sm:p-10">
            <h2 className="text-[24px] font-extrabold tracking-[-0.03em] text-ink">{t("title")}</h2>
            {sp.next && <p className="mt-2 text-[14px] font-semibold text-accent-600">{t("required")}</p>}
            <p className="mt-3 text-[14px] leading-relaxed text-muted">{t("lead")}</p>
            {errorText && (
              <p role="alert" className="mt-4 rounded-[14px] bg-red-50 px-4 py-3 text-sm text-red-800">{errorText}</p>
            )}
            {sp.notice === "confirmed" && (
              <p role="status" className="mt-4 rounded-[14px] bg-brand-50 px-4 py-3 text-sm text-brand-900">{t("confirmed")}</p>
            )}
            <div className="mt-6">
              <EmailAuthForm locale={locale} next={next} />
            </div>

            <div className="mt-8 flex items-center gap-3" aria-hidden>
              <span className="h-px flex-1 bg-stone-900/10" />
              <span className="text-[12px] font-bold tracking-[0.12em] text-muted uppercase">{t("orSocial")}</span>
              <span className="h-px flex-1 bg-stone-900/10" />
            </div>
            <p className="sr-only">{t("orSocial")}</p>
            <div className="mt-5 space-y-4">
              <GoogleButton href={googleHref} label={t("google")} />
              {bot ? <TelegramLogin bot={bot} botId={botId()} locale={locale} next={next} compact labels={{ button: t("button"), fallback: t("fallback") }} /> : <p className="text-sm text-amber-800">{t("notConfigured")}</p>}
              {botLogin && (
                <p className="text-[13px] leading-relaxed text-muted">
                  {t("viaBotHint")}{" "}
                  <a href={botLogin} target="_blank" rel="noopener" className="font-bold text-brand-700 underline underline-offset-2">{t("viaBot")}</a>
                </p>
              )}
              <p className="text-[12px] leading-relaxed text-muted">{t("emailNoBot")}</p>
            </div>
          </div>
        </div>

        {devLoginEnabled() && (
          <form action={devLogin} className="mx-auto mt-6 max-w-md space-y-3 rounded-[24px] border-2 border-dashed border-stone-900/10 p-5">
            <p className="text-[13px] font-bold text-muted">{t("dev")}</p>
            <input type="hidden" name="locale" value={locale} />
            <input type="hidden" name="next" value={next} />
            <div className="grid grid-cols-2 gap-2">
              <input name="telegram_id" defaultValue="1000001" inputMode="numeric" className="input" aria-label="telegram_id" />
              <input name="first_name" defaultValue="Test" className="input" aria-label="first_name" />
            </div>
            <button className="btn-secondary w-full rounded-[14px]">Dev login</button>
          </form>
        )}
      </div>
    </div>
  );
}
