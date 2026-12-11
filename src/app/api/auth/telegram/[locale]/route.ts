import { type NextRequest, NextResponse } from "next/server";
import { setSessionCookie, upsertTelegramUser } from "@/lib/auth/session";
import { verifyLoginWidget } from "@/lib/auth/telegram";
import { LOCALES } from "@/lib/constants";
import { allow, clientIp } from "@/lib/rate-limit";
import { safeReturnPath } from "@/lib/site";

/** Redirect target of the Telegram Login Widget. */
export async function GET(req: NextRequest, ctx: { params: Promise<{ locale: string }> }) {
  const { locale: raw } = await ctx.params;
  const locale = (LOCALES as readonly string[]).includes(raw) ? raw : "uz";
  const fail = (code: string) => NextResponse.redirect(new URL(`/${locale}/login?error=${code}`, req.url));

  if (!(await allow(`login:${await clientIp()}`, 20, 600))) return fail("rate");

  const fields = Object.fromEntries(req.nextUrl.searchParams.entries());
  const identity = verifyLoginWidget(fields, process.env.TELEGRAM_BOT_TOKEN ?? "");
  if (!identity) return fail("auth");

  const user = await upsertTelegramUser(identity, locale);
  await setSessionCookie(user.id);

  let rawNext = req.cookies.get("gc_next")?.value ?? "";
  try {
    rawNext = decodeURIComponent(rawNext);
  } catch {
    rawNext = "";
  }
  const next = safeReturnPath(rawNext);
  const target = next !== "/" ? next : `/${locale}${user.onboarding_completed_at ? "" : "/profile"}`;
  const res = NextResponse.redirect(new URL(target, req.url));
  res.cookies.delete({ name: "gc_next", path: "/api/auth" });
  return res;
}
