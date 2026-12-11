import "server-only";
import { cookies, headers } from "next/headers";
import { siteUrl } from "../site";
import { PKCE_COOKIE, type PkceState } from "./pkce";

export { newPkce, normalizeEmail, parsePkce, PASSWORD_MIN, type PkceState } from "./pkce";

/**
 * Google and email + password logins go through Supabase Auth (its plain HTTP API). We only use it
 * to prove who the person is: right after that we look up (or create) our own `users` row and set
 * the usual site session cookie (see session.ts). No Supabase session is kept.
 *
 * Google and email confirmation links use PKCE: the code verifier waits in a short-lived httpOnly
 * cookie until Supabase sends the browser back to /api/auth/callback?code=…
 */
export { PKCE_COOKIE } from "./pkce";

export interface AuthUser {
  id: string;
  email?: string | null;
  email_confirmed_at?: string | null;
  identities?: unknown[] | null;
  user_metadata?: Record<string, unknown> | null;
}

export type AuthResult =
  | { ok: true; user: AuthUser; session: boolean }
  | { ok: false; status: number; code: string };

function config(): { url: string; key: string } {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/$/, "");
  // The public key is enough for these calls; fall back to the server key if it is not set.
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error("NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY must be set");
  return { url, key };
}

async function call(path: string, body: Record<string, unknown>): Promise<AuthResult> {
  const { url, key } = config();
  let res: Response;
  try {
    res = await fetch(`${url}/auth/v1/${path}`, {
      method: "POST",
      headers: { apikey: key, authorization: `Bearer ${key}`, "content-type": "application/json" },
      body: JSON.stringify(body),
      cache: "no-store",
    });
  } catch {
    return { ok: false, status: 0, code: "network" };
  }
  const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  if (!res.ok) {
    const code = String(data.error_code ?? data.code ?? data.error ?? "unknown");
    return { ok: false, status: res.status, code };
  }
  // Token responses carry { access_token, user }; sign-up without auto-confirm returns the user itself.
  const user = (data.user ?? data) as AuthUser;
  if (typeof user?.id !== "string") return { ok: false, status: res.status, code: "no_user" };
  return { ok: true, user, session: typeof data.access_token === "string" };
}

export function googleAuthorizeUrl(redirectTo: string, challenge: string): string {
  const { url } = config();
  const qs = new URLSearchParams({
    provider: "google",
    redirect_to: redirectTo,
    code_challenge: challenge,
    code_challenge_method: "s256",
    // Always show Google's account picker, so a shared computer doesn't silently reuse an account.
    prompt: "select_account",
  });
  return `${url}/auth/v1/authorize?${qs}`;
}

export function exchangeCode(code: string, verifier: string): Promise<AuthResult> {
  return call("token?grant_type=pkce", { auth_code: code, code_verifier: verifier });
}

export function passwordLogin(email: string, password: string): Promise<AuthResult> {
  return call("token?grant_type=password", { email, password });
}

export function signUp(email: string, password: string, redirectTo: string, challenge: string): Promise<AuthResult> {
  return call(`signup?redirect_to=${encodeURIComponent(redirectTo)}`, {
    email,
    password,
    code_challenge: challenge,
    code_challenge_method: "s256",
  });
}

export async function savePkce(state: PkceState): Promise<void> {
  (await cookies()).set(PKCE_COOKIE, Buffer.from(JSON.stringify(state)).toString("base64url"), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/api/auth",
    // Email confirmation can take a while; a Google round trip takes seconds.
    maxAge: state.kind === "email" ? 24 * 60 * 60 : 15 * 60,
  });
}

/** The address the person is actually on (so previews and custom domains work), else NEXT_PUBLIC_SITE_URL. */
export async function requestOrigin(): Promise<string> {
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host");
  if (host && /^[A-Za-z0-9.-]+(:\d+)?$/.test(host)) {
    const local = host.startsWith("localhost") || host.startsWith("127.");
    const proto = h.get("x-forwarded-proto") ?? (local ? "http" : "https");
    return `${proto === "http" ? "http" : "https"}://${host}`;
  }
  return siteUrl();
}

export async function callbackUrl(): Promise<string> {
  return `${await requestOrigin()}/api/auth/callback`;
}

/** A first name from the Google profile (nothing for email accounts). */
export function authDisplayName(u: AuthUser): string | null {
  const m = u.user_metadata ?? {};
  const n = [m.given_name, m.full_name, m.name].find((x) => typeof x === "string" && x.trim());
  return typeof n === "string" ? n.trim().split(/\s+/)[0]!.slice(0, 128) : null;
}
