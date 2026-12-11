"use server";

import { redirect } from "next/navigation";
import { afterLoginPath } from "@/lib/auth/after-login";
import { devLoginEnabled } from "@/lib/auth/dev";
import { clearSessionCookie, getCurrentUser, setSessionCookie, upsertTelegramUser } from "@/lib/auth/session";
import { type AuthUser, callbackUrl, newPkce, normalizeEmail, PASSWORD_MIN, passwordLogin, savePkce, signUp } from "@/lib/auth/supabase-auth";
import { LOCALES } from "@/lib/constants";
import { allow, clientIp } from "@/lib/rate-limit";
import { safeReturnPath } from "@/lib/site";
import { userForAuthAccount } from "@/lib/users";

const loc = (v: FormDataEntryValue | null) => (LOCALES as readonly string[]).includes(String(v)) ? String(v) : "uz";

export async function logout(formData: FormData) {
  await clearSessionCookie();
  redirect(`/${loc(formData.get("locale"))}`);
}

/** Local development only: log in as a fake Telegram user without the widget. */
export async function devLogin(formData: FormData) {
  if (!devLoginEnabled()) throw new Error("dev login is disabled");
  if (!(await allow(`devlogin:${await clientIp()}`, 30, 60))) throw new Error("rate limited");
  const id = Number(formData.get("telegram_id"));
  if (!Number.isSafeInteger(id) || id <= 0) throw new Error("bad id");
  const locale = loc(formData.get("locale"));
  const user = await upsertTelegramUser({ id, first_name: String(formData.get("first_name") || "Test").slice(0, 64), username: null }, locale);
  await setSessionCookie(user.id);
  const next = safeReturnPath(String(formData.get("next") || ""));
  redirect(next === "/" ? `/${locale}${user.onboarding_completed_at ? "" : "/profile"}` : next);
}

export interface EmailAuthState {
  error?: "invalid" | "password" | "credentials" | "notConfirmed" | "taken" | "rate" | "linked_elsewhere" | "already_linked" | "generic";
  /** Sign-up done, but Supabase wants the email confirmed first. */
  checkInbox?: string;
}

/**
 * Email + password: sign in, create an account, or (from the profile) add an email login to the
 * signed-in Telegram account. `mode` is "signin" | "signup" | "link".
 */
export async function emailAuth(_prev: EmailAuthState, formData: FormData): Promise<EmailAuthState> {
  const mode = formData.get("mode");
  const locale = loc(formData.get("locale"));
  const email = normalizeEmail(formData.get("email"));
  const password = String(formData.get("password") ?? "");
  if (!email) return { error: "invalid" };
  if (password.length < PASSWORD_MIN || password.length > 72) return { error: "password" };
  if (!(await allow(`email:${await clientIp()}`, 10, 600)) || !(await allow(`email:${email}`, 10, 600))) return { error: "rate" };

  const current = await getCurrentUser();
  if (mode === "link" && !current) return { error: "generic" };

  if (mode === "signin") {
    const r = await passwordLogin(email, password);
    if (!r.ok) {
      if (r.code === "email_not_confirmed") return { error: "notConfirmed" };
      if (r.status === 429) return { error: "rate" };
      return { error: r.status === 400 ? "credentials" : "generic" };
    }
    return finish(r.user, locale, null, formData);
  }

  // signup / link
  const { verifier, challenge } = newPkce();
  const r = await signUp(email, password, await callbackUrl(), challenge);
  if (!r.ok) {
    if (r.code === "user_already_exists" || r.code === "email_exists") return { error: "taken" };
    if (r.code === "weak_password") return { error: "password" };
    if (r.status === 429 || r.code === "over_email_send_rate_limit") return { error: "rate" };
    return { error: r.code === "email_address_invalid" || r.code === "validation_failed" ? "invalid" : "generic" };
  }
  // With email confirmation on, Supabase hides "already registered" behind a user without identities.
  if (Array.isArray(r.user.identities) && r.user.identities.length === 0) return { error: "taken" };

  if (mode === "link") {
    // Link right away: the letter only confirms the address, the account is already theirs.
    const linked = await userForAuthAccount({ id: r.user.id, email, name: null }, locale, current);
    if (!linked.ok) return { error: linked.error === "db" ? "generic" : linked.error };
    if (!r.session) return { checkInbox: email };
    redirect(`/${locale}/profile?linked=email`);
  }

  if (!r.session) {
    await savePkce({ v: verifier, kind: "email", locale });
    return { checkInbox: email };
  }
  return finish(r.user, locale, null, formData);
}

async function finish(authUser: AuthUser, locale: string, current: null, formData: FormData): Promise<EmailAuthState> {
  const linked = await userForAuthAccount({ id: authUser.id, email: authUser.email?.toLowerCase() ?? null, name: null }, locale, current);
  if (!linked.ok) return { error: linked.error === "db" ? "generic" : linked.error };
  await setSessionCookie(linked.user.id);
  redirect(afterLoginPath(linked.user, linked.user.language ?? locale, String(formData.get("next") ?? "")));
}
