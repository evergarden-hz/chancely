"use server";

import { redirect } from "next/navigation";
import { devLoginEnabled } from "@/lib/auth/dev";
import { clearSessionCookie, setSessionCookie, upsertTelegramUser } from "@/lib/auth/session";
import { LOCALES } from "@/lib/constants";
import { allow, clientIp } from "@/lib/rate-limit";
import { safeReturnPath } from "@/lib/site";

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
