"use client";

import { useTranslations } from "next-intl";
import { useActionState, useState } from "react";
import { emailAuth, type EmailAuthState } from "@/app/actions/auth";

/**
 * Email + password. On the login page: "Log in" / "Sign up" tabs.
 * On the profile page (mode "link"): add an email login to the signed-in account.
 */
export function EmailAuthForm({ locale, next, mode = "login" }: { locale: string; next?: string; mode?: "login" | "link" }) {
  const t = useTranslations("login");
  const [tab, setTab] = useState<"signin" | "signup">("signin");
  const [state, action, pending] = useActionState<EmailAuthState, FormData>(emailAuth, {});
  const formMode = mode === "link" ? "link" : tab;

  if (state.checkInbox) {
    return (
      <p role="status" className="rounded-[14px] bg-brand-50 px-4 py-3 text-left text-[14px] leading-relaxed text-brand-900">
        {t("checkInbox", { email: state.checkInbox })}
      </p>
    );
  }

  return (
    <form action={action} className="space-y-3 text-left">
      {mode === "login" && (
        <div role="tablist" className="grid grid-cols-2 gap-1 rounded-[14px] bg-stone-100 p-1">
          {(["signin", "signup"] as const).map((k) => (
            <button
              key={k}
              type="button"
              role="tab"
              aria-selected={tab === k}
              onClick={() => setTab(k)}
              className={`rounded-[10px] px-3 py-2 text-[14px] font-bold transition-colors ${tab === k ? "bg-surface text-ink shadow-sm" : "text-muted hover:text-ink"}`}
            >
              {t(k === "signin" ? "signinTab" : "signupTab")}
            </button>
          ))}
        </div>
      )}
      <input type="hidden" name="mode" value={formMode} />
      <input type="hidden" name="locale" value={locale} />
      {next && <input type="hidden" name="next" value={next} />}
      <label className="block">
        <span className="label">{t("email")}</span>
        <input name="email" type="email" required autoComplete="email" maxLength={254} className="input" />
      </label>
      <label className="block">
        <span className="label">{t("password")}</span>
        <input
          name="password"
          type="password"
          required
          minLength={8}
          maxLength={72}
          autoComplete={formMode === "signin" ? "current-password" : "new-password"}
          className="input"
        />
        {formMode !== "signin" && <span className="mt-1 block text-[12px] text-muted">{t("passwordHint")}</span>}
      </label>
      {state.error && (
        <p role="alert" className="rounded-[14px] bg-red-50 px-4 py-3 text-sm text-red-800">
          {state.error === "rate" ? t("tooMany") : state.error === "generic" ? t("failed") : t(`err_${state.error}`)}
        </p>
      )}
      <button disabled={pending} className="btn-primary w-full rounded-[14px] py-3 text-[15px] font-bold disabled:opacity-60">
        {mode === "link" ? t("signupButton") : t(tab === "signin" ? "signinButton" : "signupButton")}
      </button>
    </form>
  );
}
