import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { db, must } from "./db/client";
import { countryName } from "./format";
import type { ApplicantProfile, TestScore } from "./applicant";

/**
 * Personal keys for the Chrome extension (extension/). The key is shown once; only its
 * SHA-256 is stored. A key can only read the applicant profile (GET /api/extension/profile).
 */
const MAX_ACTIVE = 5;
const hash = (token: string) => createHash("sha256").update(token).digest("hex");

export interface ExtensionToken {
  id: string;
  created_at: string;
  last_used_at: string | null;
}

export async function extensionTokensOf(userId: string): Promise<ExtensionToken[]> {
  return must(
    await db().from("extension_tokens").select("id, created_at, last_used_at").eq("user_id", userId).is("revoked_at", null).order("created_at", { ascending: false }),
  ) as ExtensionToken[];
}

export async function createExtensionToken(userId: string): Promise<{ token: string } | { error: "tooMany" }> {
  if ((await extensionTokensOf(userId)).length >= MAX_ACTIVE) return { error: "tooMany" };
  const token = `gc_${randomBytes(32).toString("base64url")}`;
  must(await db().from("extension_tokens").insert({ user_id: userId, token_hash: hash(token) }));
  return { token };
}

export async function revokeExtensionToken(userId: string, id: string): Promise<void> {
  await db().from("extension_tokens").update({ revoked_at: new Date().toISOString() }).eq("user_id", userId).eq("id", id);
}

/** The user behind an active key, or null. Marks the key as used. */
export async function userForExtensionToken(token: string): Promise<string | null> {
  if (!/^gc_[A-Za-z0-9_-]{43}$/.test(token)) return null;
  const { data } = await db().from("extension_tokens").select("id, user_id").eq("token_hash", hash(token)).is("revoked_at", null).maybeSingle();
  if (!data) return null;
  await db().from("extension_tokens").update({ last_used_at: new Date().toISOString() }).eq("id", data.id);
  return data.user_id as string;
}

/**
 * What the extension may type into a form: flat keys the matcher knows (extension/match.js).
 * No essays, documents, recommenders or grades: only short fields that forms ask for.
 */
export async function extensionProfileOf(userId: string): Promise<Record<string, string>> {
  const [p, tests] = await Promise.all([
    db().from("applicant_profiles").select("*").eq("user_id", userId).maybeSingle(),
    db().from("test_scores").select("test, score, taken_on").eq("user_id", userId).order("taken_on", { ascending: false, nullsFirst: false }),
  ]);
  const prof = (must(p) as ApplicantProfile | null) ?? null;
  const out: Record<string, string | null | undefined> = {
    first_name: prof?.legal_first_name,
    last_name: prof?.legal_last_name,
    full_name: [prof?.legal_first_name, prof?.legal_last_name].filter(Boolean).join(" "),
    email: prof?.contact_email,
    phone: prof?.contact_phone,
    city: prof?.city,
    country: prof?.citizenship ? countryName(prof.citizenship, "en") : null,
    country_code: prof?.citizenship,
    school: prof?.school_name,
    gpa: prof?.grade_avg == null ? null : String(Number(prof.grade_avg)),
  };
  // Newest score per test (rows come newest first).
  for (const t of must(tests) as Pick<TestScore, "test" | "score">[]) {
    if (t.test !== "other") out[`test_${t.test}`] ??= String(Number(t.score));
  }
  return Object.fromEntries(Object.entries(out).filter((e): e is [string, string] => !!e[1]));
}
