import { type NextRequest, NextResponse } from "next/server";
import { readBotLoginToken } from "@/lib/auth/bot-login";
import { setSessionCookie } from "@/lib/auth/session";
import { LOCALES } from "@/lib/constants";
import { db } from "@/lib/db/client";
import { allow, clientIp } from "@/lib/rate-limit";
import { safeReturnPath } from "@/lib/site";
import type { AppUser } from "@/lib/types";

export const dynamic = "force-dynamic";

/** Target of the "Log in to the site" button the bot sends (see src/bot/bot.ts, sendLoginLink). */
export async function GET(req: NextRequest) {
  const fail = (locale: string, code: string) => NextResponse.redirect(new URL(`/${locale}/login?error=${code}`, req.url));
  if (!(await allow(`login:${await clientIp()}`, 20, 600))) return fail("uz", "rate");

  const userId = await readBotLoginToken(req.nextUrl.searchParams.get("t"));
  if (!userId) return fail("uz", "expired");
  const { data } = await db().from("users").select("*").eq("id", userId).maybeSingle();
  const user = data as AppUser | null;
  if (!user) return fail("uz", "auth");
  const locale = (LOCALES as readonly string[]).includes(user.language) ? user.language : "uz";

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
