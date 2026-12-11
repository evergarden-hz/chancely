import { createHash, randomBytes } from "node:crypto";

/** Pure helpers for the Google / email logins (see supabase-auth.ts). */
export const PKCE_COOKIE = "gc_pkce";

export type PkceKind = "google" | "email";
export interface PkceState {
  v: string;
  kind: PkceKind;
  locale: string;
}

/** RFC 7636 verifier and S256 challenge. */
export function newPkce(): { verifier: string; challenge: string } {
  const verifier = randomBytes(48).toString("base64url");
  return { verifier, challenge: createHash("sha256").update(verifier).digest("base64url") };
}

export function parsePkce(raw: string | undefined): PkceState | null {
  if (!raw || raw.length > 1000) return null;
  try {
    const s = JSON.parse(Buffer.from(raw, "base64url").toString("utf8")) as Partial<PkceState>;
    if (typeof s.v !== "string" || !/^[A-Za-z0-9_-]{43,128}$/.test(s.v)) return null;
    if (s.kind !== "google" && s.kind !== "email") return null;
    return { v: s.v, kind: s.kind, locale: typeof s.locale === "string" ? s.locale : "uz" };
  } catch {
    return null;
  }
}

export const PASSWORD_MIN = 8;

export function normalizeEmail(raw: unknown): string | null {
  const e = String(raw ?? "").trim().toLowerCase();
  return e.length <= 254 && /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e) ? e : null;
}
