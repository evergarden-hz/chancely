import { type NextRequest, NextResponse } from "next/server";
import { callbackUrl, googleAuthorizeUrl, newPkce, savePkce } from "@/lib/auth/supabase-auth";
import { LOCALES } from "@/lib/constants";
import { allow, clientIp } from "@/lib/rate-limit";
import { safeReturnPath } from "@/lib/site";

export const dynamic = "force-dynamic";

/** "Continue with Google": start the Supabase Auth Google login (PKCE). Back at /api/auth/callback. */
export async function GET(req: NextRequest, ctx: { params: Promise<{ locale: string }> }) {
  const { locale: raw } = await ctx.params;
  const locale = (LOCALES as readonly string[]).includes(raw) ? raw : "uz";
  const back = req.nextUrl.searchParams.get("from") === "profile" ? "profile" : "login";
  if (!(await allow(`login:${await clientIp()}`, 20, 600))) {
    return NextResponse.redirect(new URL(`/${locale}/${back}?error=rate`, req.url));
  }

  const { verifier, challenge } = newPkce();
  await savePkce({ v: verifier, kind: "google", locale });
  const res = NextResponse.redirect(googleAuthorizeUrl(await callbackUrl(), challenge));
  const next = safeReturnPath(req.nextUrl.searchParams.get("next"));
  const target = back === "profile" ? `/${locale}/profile?linked=google` : next;
  if (target !== "/") {
    res.cookies.set("gc_next", encodeURIComponent(target), { path: "/api/auth", maxAge: 900, sameSite: "lax" });
  }
  return res;
}
