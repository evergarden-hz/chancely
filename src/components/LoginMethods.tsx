import { getTranslations } from "next-intl/server";
import { botId, botUsername } from "@/lib/site";
import type { AppUser } from "@/lib/types";
import { EmailAuthForm } from "./EmailAuthForm";
import { GoogleButton } from "./GoogleButton";
import { TelegramLogin } from "./TelegramLogin";

/** Profile card: which logins the account has, and buttons to add the missing one. */
export async function LoginMethods({ user, locale, linked, error }: { user: AppUser; locale: string; linked?: string; error?: string }) {
  const t = await getTranslations("profile");
  const tl = await getTranslations("login");
  const bot = botUsername();
  const KNOWN = ["linked_elsewhere", "already_linked", "telegram_taken", "linkExpired"];
  const errorText = !error ? null : error === "rate" ? tl("tooMany") : KNOWN.includes(error) ? tl(`err_${error}`) : tl("failed");

  const row = (label: string, value: string | null) => (
    <div className="flex items-baseline justify-between gap-3 text-[14px]">
      <span className="font-bold text-ink">{label}</span>
      <span className={`truncate ${value ? "font-semibold text-brand-700 dark:text-brand-300" : "text-muted"}`}>{value ?? t("notConnected")}</span>
    </div>
  );

  return (
    <section className="surface space-y-4 p-5">
      <h2 className="text-[16px] font-extrabold tracking-[-0.02em] text-ink">{t("loginMethods")}</h2>
      {linked && <p role="status" className="rounded-[12px] bg-brand-50 px-3 py-2 text-[13px] text-brand-900">{t("linkedOk")}</p>}
      {errorText && <p role="alert" className="rounded-[12px] bg-red-50 px-3 py-2 text-[13px] text-red-800">{errorText}</p>}
      <div className="space-y-2">
        {row(t("methodTelegram"), user.telegram_id === null ? null : user.telegram_username ? `@${user.telegram_username}` : "✓")}
        {row(t("methodEmail"), user.auth_user_id ? user.email ?? "✓" : null)}
      </div>

      {!user.auth_user_id && (
        <div className="space-y-3 border-t border-stone-900/10 pt-4">
          <GoogleButton href={`/api/auth/google/${locale}?from=profile`} label={t("connectGoogle")} />
          <p className="text-[12px] font-bold text-muted">{t("addEmail")}</p>
          <EmailAuthForm locale={locale} mode="link" />
        </div>
      )}

      {user.telegram_id === null && bot && (
        <div className="space-y-2 border-t border-stone-900/10 pt-4 text-center">
          <p className="text-[13px] font-bold text-ink">{t("connectTelegram")}</p>
          <p className="text-[12px] text-muted">{t("telegramWhy")}</p>
          <TelegramLogin bot={bot} botId={botId()} locale={locale} next={`/${locale}/profile`} labels={{ button: t("connectTelegram"), fallback: tl("fallback") }} />
        </div>
      )}
    </section>
  );
}
