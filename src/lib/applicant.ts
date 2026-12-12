import "server-only";
import { PRO_DOC_QUOTA_BYTES } from "./pro";
import { isProUser } from "./pro-store";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { emptyUserFolder } from "./account";
import { DOC_QUOTA_BYTES, DOCS_BUCKET } from "./constants";
import { db, must } from "./db/client";
import { countryName } from "./format";
import {
  ApplicantProfileSchema,
  countWords,
  DocumentSaveSchema,
  DocumentUploadSchema,
  EssaySchema,
  RecommenderSchema,
  TestScoreSchema,
  type ApplicantProfileInput,
} from "./schemas/applicant";
import type { Locale } from "./types";

/**
 * "Data for applications" (v2 §1.1–1.2). Shared by the site's server actions and, later, the Mini App:
 * callers pass the user id from the verified session, never one from the client.
 */

export type ApplicantError = "invalid" | "rate" | "generic" | "fileTooBig" | "fileType" | "quota";
type Result = { ok: true } | { error: ApplicantError };

export interface ApplicantProfile extends ApplicantProfileInput {
  user_id: string;
}
export interface TestScore {
  id: string;
  test: string;
  test_name: string | null;
  score: number;
  sub_scores: string | null;
  taken_on: string | null;
  valid_until: string | null;
}
export interface Essay {
  id: string;
  title: string;
  tags: string[];
  updated_at: string;
  body: string;
  words: number;
  versions: { id: string; words: number; created_at: string; body: string }[];
}
export interface Recommender {
  id: string;
  name: string;
  position: string | null;
  contact: string | null;
  status: string;
  note: string | null;
}
export interface ApplicantDocument {
  id: string;
  kind: string;
  title: string;
  file_name: string | null;
  size_bytes: number;
  created_at: string;
}

export const EMPTY_PROFILE: ApplicantProfileInput = {
  legal_first_name: null,
  legal_last_name: null,
  citizenship: null,
  city: null,
  contact_email: null,
  contact_phone: null,
  school_name: null,
  grade_avg: null,
  grades: {},
};

// The audience is in Uzbekistan; the rest of the world is rare enough for a short list.
const CITIZENSHIPS = ["UZ", "KZ", "KG", "TJ", "TM", "AF", "AZ", "RU", "TR"];

/** [code, name] pairs for the citizenship select; the user's current value is always included. */
export function citizenshipOptions(current: string | null, locale: Locale): [string, string][] {
  return [...new Set([...CITIZENSHIPS, ...(current ? [current] : [])])].map((c) => [c, countryName(c, locale)]);
}

export async function applicantDataOf(userId: string) {
  const q = (table: string, cols = "*") => db().from(table).select(cols).eq("user_id", userId);
  const [profile, tests, essays, versions, recommenders, documents, quotaBytes] = await Promise.all([
    q("applicant_profiles").maybeSingle(),
    q("test_scores").order("taken_on", { ascending: false, nullsFirst: false }),
    q("essays").order("updated_at", { ascending: false }),
    q("essay_versions", "id, essay_id, body, words, created_at").order("created_at", { ascending: false }),
    q("recommenders").order("created_at"),
    q("documents", "id, kind, title, file_name, size_bytes, created_at").order("created_at", { ascending: false }),
    docQuotaOf(userId),
  ]);
  const allVersions = must(versions) as unknown as ({ essay_id: string } & Essay["versions"][number])[];
  const docs = must(documents) as unknown as ApplicantDocument[];
  return {
    profile: { ...EMPTY_PROFILE, ...((must(profile) as unknown as ApplicantProfile | null) ?? {}) },
    tests: (must(tests) as unknown as TestScore[]).map((t) => ({ ...t, score: Number(t.score) })),
    essays: (must(essays) as unknown as Omit<Essay, "body" | "words" | "versions">[]).map((e) => {
      const v = allVersions.filter((x) => x.essay_id === e.id);
      return { ...e, body: v[0]?.body ?? "", words: v[0]?.words ?? 0, versions: v };
    }),
    recommenders: must(recommenders) as unknown as Recommender[],
    documents: docs,
    usedBytes: docs.reduce((s, d) => s + d.size_bytes, 0),
    quotaBytes,
  };
}
export type ApplicantData = Awaited<ReturnType<typeof applicantDataOf>>;

export async function saveApplicantProfileFor(userId: string, input: unknown): Promise<Result> {
  const parsed = ApplicantProfileSchema.safeParse(input);
  if (!parsed.success) return { error: "invalid" };
  const { error } = await db().from("applicant_profiles").upsert({ ...parsed.data, user_id: userId });
  return error ? { error: "generic" } : { ok: true };
}

const isId = (id: unknown): id is string => z.uuid().safeParse(id).success;

/** Delete one of the user's own rows; a foreign id simply matches nothing. */
async function deleteOwn(table: string, userId: string, id: unknown): Promise<void> {
  if (isId(id)) await db().from(table).delete().eq("id", id).eq("user_id", userId);
}

async function upsertOwn(table: string, userId: string, id: unknown, row: Record<string, unknown>): Promise<Result> {
  const { error } = isId(id)
    ? await db().from(table).update(row).eq("id", id).eq("user_id", userId)
    : await db().from(table).insert({ ...row, user_id: userId });
  return error ? { error: "generic" } : { ok: true };
}

export async function saveTestScoreFor(userId: string, id: unknown, input: unknown): Promise<Result> {
  const parsed = TestScoreSchema.safeParse(input);
  if (!parsed.success) return { error: "invalid" };
  return upsertOwn("test_scores", userId, id, { ...parsed.data, test_name: parsed.data.test === "other" ? parsed.data.test_name : null });
}
export const deleteTestScoreFor = (userId: string, id: unknown) => deleteOwn("test_scores", userId, id);

export async function saveRecommenderFor(userId: string, id: unknown, input: unknown): Promise<Result> {
  const parsed = RecommenderSchema.safeParse(input);
  if (!parsed.success) return { error: "invalid" };
  return upsertOwn("recommenders", userId, id, parsed.data);
}
export const deleteRecommenderFor = (userId: string, id: unknown) => deleteOwn("recommenders", userId, id);

/** Create or update an essay. A changed text becomes a new version; the old ones stay as history. */
export async function saveEssayFor(userId: string, id: unknown, input: unknown): Promise<Result> {
  const parsed = EssaySchema.safeParse(input);
  if (!parsed.success) return { error: "invalid" };
  const { body, ...meta } = parsed.data;
  let essayId: string;
  if (isId(id)) {
    const { data } = await db().from("essays").update(meta).eq("id", id).eq("user_id", userId).select("id").maybeSingle();
    if (!data) return { error: "invalid" };
    essayId = id;
    const { data: last } = await db().from("essay_versions").select("body").eq("essay_id", id).order("created_at", { ascending: false }).limit(1).maybeSingle();
    if (last?.body === body) return { ok: true };
  } else {
    const { data, error } = await db().from("essays").insert({ ...meta, user_id: userId }).select("id").single();
    if (error) return { error: "generic" };
    essayId = data.id;
  }
  const { error } = await db().from("essay_versions").insert({ essay_id: essayId, user_id: userId, body, words: countWords(body) });
  return error ? { error: "generic" } : { ok: true };
}
export const deleteEssayFor = (userId: string, id: unknown) => deleteOwn("essays", userId, id);

// ---------------------------------------------------------------------------
// Documents: the browser uploads straight to the private bucket with a one-time
// signed URL (same flow as portfolio proofs), then the server records the file.
// ---------------------------------------------------------------------------

const EXT: Record<string, string> = { "application/pdf": "pdf", "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };

/** 50 MB free, 500 MB with GoChance Pro. */
async function docQuotaOf(userId: string): Promise<number> {
  return (await isProUser(userId)) ? PRO_DOC_QUOTA_BYTES : DOC_QUOTA_BYTES;
}

async function usedBytes(userId: string): Promise<number> {
  const rows = must(await db().from("documents").select("size_bytes").eq("user_id", userId)) as { size_bytes: number }[];
  return rows.reduce((s, r) => s + r.size_bytes, 0);
}

export async function prepareDocumentUploadFor(userId: string, input: unknown): Promise<{ path: string; token: string } | { error: ApplicantError }> {
  const parsed = DocumentUploadSchema.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues.some((i) => i.path[0] === "size") ? "fileTooBig" : "fileType" };
  const [used, quota] = await Promise.all([usedBytes(userId), docQuotaOf(userId)]);
  if (used + parsed.data.size > quota) return { error: "quota" };
  const path = `${userId}/${randomUUID()}.${EXT[parsed.data.mime_type]}`;
  const { data, error } = await db().storage.from(DOCS_BUCKET).createSignedUploadUrl(path);
  return error || !data ? { error: "generic" } : { path, token: data.token };
}

export async function saveDocumentFor(userId: string, input: unknown): Promise<Result> {
  const parsed = DocumentSaveSchema.safeParse(input);
  if (!parsed.success || !parsed.data.path.startsWith(`${userId}/`)) return { error: "invalid" };
  const { path, file_name, ...rest } = parsed.data;
  // The size is taken from storage, not from the client: the 50 MB quota counts real bytes.
  const name = path.slice(userId.length + 1);
  const { data: files } = await db().storage.from(DOCS_BUCKET).list(userId, { search: name, limit: 1 });
  const size = Number(files?.find((f) => f.name === name)?.metadata?.size ?? 0);
  if (!size) return { error: "invalid" };
  const { error } = await db().from("documents").insert({ ...rest, user_id: userId, file_path: path, file_name: (file_name ?? "file").replace(/[\u0000-\u001f]/g, ""), size_bytes: size });
  if (error) {
    await db().storage.from(DOCS_BUCKET).remove([path]);
    return { error: error.message.includes("quota") ? "quota" : "generic" };
  }
  return { ok: true };
}

export async function deleteDocumentFor(userId: string, id: unknown): Promise<void> {
  if (!isId(id)) return;
  const { data } = await db().from("documents").select("file_path").eq("id", id).eq("user_id", userId).maybeSingle();
  if (!data) return;
  await db().storage.from(DOCS_BUCKET).remove([data.file_path]);
  await db().from("documents").delete().eq("id", id).eq("user_id", userId);
}

/** "Delete all documents": every file in the user's folder (even ones never recorded), then the rows. */
export async function deleteAllDocumentsFor(userId: string): Promise<boolean> {
  if (!(await emptyUserFolder(DOCS_BUCKET, userId))) return false;
  return !(await db().from("documents").delete().eq("user_id", userId)).error;
}

/** Owner-only, 5-minute link to a document. */
export async function documentUrlFor(userId: string, id: string): Promise<string | null> {
  if (!isId(id)) return null;
  const { data } = await db().from("documents").select("file_path, file_name").eq("id", id).eq("user_id", userId).maybeSingle();
  if (!data) return null;
  const { data: signed } = await db().storage.from(DOCS_BUCKET).createSignedUrl(data.file_path, 300, { download: data.file_name ?? true });
  return signed?.signedUrl ?? null;
}
