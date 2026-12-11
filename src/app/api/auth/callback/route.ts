import { type NextRequest, NextResponse } from "next/server";
import { afterLoginPath } from "@/lib/auth/after-login";
import { getCurrentUser, setSessionCookie } from "@/lib/auth/session";
import { authDisplayName, exchangeCode, PKCE_COOKIE, parsePkce } from "@/lib/auth/supabase-auth";
import { LOCALES } from "@/lib/constants";
import { allow, clientIp } from "@/lib/rate-limit";
import { userForAuthAccount } from "@/lib/users";

export const dynamic = "force-dynamic";

/**
 * Supabase Auth sends the browser here after "Continue with Google" and after the link in the
 * "confirm your email" letter, with ?code=… (PKCE). We check it, then sign in with our own cookie.
 */
export async function GET(req: NextRequest) {
  const pkce = parsePkce(req.cookies.get(PKCE_COOKIE)?.value);
  const signedIn = await getCurrentUser();
  const locale = (LOCALES as readonly string[]).includes(pkce?.locale ?? "") ? pkce!.locale : signedIn?.language ?? "uz";
  const page = signedIn ? "profile" : "login";
  const go = (path: string) => {
    const res = NextResponse.redirect(new URL(path, req.url));
    res.cookies.delete({ name: PKCE_COOKIE, path: "/api/auth" });
    res.cookies.delete({ name: "gc_next", path: "/api/auth" });
    return res;
  };

  if (!(await allow(`login:${await clientIp()}`, 20, 600))) return go(`/${locale}/${page}?error=rate`);

  const code = req.nextUrl.searchParams.get("code");
  if (!code || !/^[A-Za-z0-9_-]{8,200}$/.test(code)) {
    // Supabase reports problems as ?error=…; an expired confirmation link lands here too.
    const err = req.nextUrl.searchParams.get("error_code") ?? req.nextUrl.searchParams.get("error");
    return go(`/${locale}/${page}?error=${err === "otp_expired" ? "linkExpired" : "auth"}`);
  }

  // The confirmation letter was opened in another browser: the email is confirmed by Supabase
  // already, we just can't finish the login here. Ask to sign in with the password.
  if (!pkce) return go(`/${locale}/login?notice=confirmed`);

  const result = await exchangeCode(code, pkce.v);
  if (!result.ok) return go(`/${locale}/${page}?error=${pkce.kind === "email" ? "linkExpired" : "auth"}`);

  const linked = await userForAuthAccount(
    { id: result.user.id, email: result.user.email?.toLowerCase() ?? null, name: authDisplayName(result.user) },
    locale,
    signedIn,
  );
  if (!linked.ok) return go(`/${locale}/${page}?error=${linked.error === "db" ? "auth" : linked.error}`);

  await setSessionCookie(linked.user.id);
  return go(afterLoginPath(linked.user, linked.user.language ?? locale, req.cookies.get("gc_next")?.value));
}
