"use server";

import { revalidatePath } from "next/cache";
import {
  type ApplicantError,
  deleteAllDocumentsFor,
  deleteDocumentFor,
  deleteEssayFor,
  deleteRecommenderFor,
  deleteTestScoreFor,
  prepareDocumentUploadFor,
  saveApplicantProfileFor,
  saveDocumentFor,
  saveEssayFor,
  saveRecommenderFor,
  saveTestScoreFor,
} from "@/lib/applicant";
import { z } from "zod";
import { requireUser } from "@/lib/auth/guard";
import { createExtensionToken, revokeExtensionToken } from "@/lib/extension";
import { allow } from "@/lib/rate-limit";
import { db } from "@/lib/db/client";
import { reviewEnabled, reviewEssay } from "@/lib/essay-review";
import { isPro } from "@/lib/pro";
import { telegramBotLink } from "@/lib/site";
import { GRADE_SUBJECTS, GRADE_YEARS } from "@/lib/schemas/applicant";

export interface ApplicantState {
  ok?: boolean;
  error?: ApplicantError;
}

const s = (fd: FormData, k: string) => {
  const v = fd.get(k);
  return v === null ? null : String(v).trim() || null;
};
const n = (fd: FormData, k: string) => {
  const v = s(fd, k)?.replace(",", ".");
  return v ? Number(v) : null;
};

async function guarded(fn: (userId: string) => Promise<{ ok: true } | { error: ApplicantError } | void>): Promise<ApplicantState> {
  const user = await requireUser();
  if (!(await allow(`act:${user.id}`, 120, 60))) return { error: "rate" };
  const res = await fn(user.id);
  revalidatePath("/[locale]/apply-profile", "page");
  return res && "error" in res ? { error: res.error } : { ok: true };
}

export async function saveApplicantProfile(_prev: ApplicantState, fd: FormData): Promise<ApplicantState> {
  const grades: Record<string, Record<string, number>> = {};
  for (const y of GRADE_YEARS) {
    for (const sub of GRADE_SUBJECTS) {
      const v = n(fd, `g_${y}_${sub}`);
      if (v !== null) (grades[y] ??= {})[sub] = v;
    }
  }
  return guarded((uid) =>
    saveApplicantProfileFor(uid, {
      legal_first_name: s(fd, "legal_first_name"),
      legal_last_name: s(fd, "legal_last_name"),
      citizenship: s(fd, "citizenship")?.toUpperCase() ?? null,
      city: s(fd, "city"),
      contact_email: s(fd, "contact_email"),
      contact_phone: s(fd, "contact_phone"),
      school_name: s(fd, "school_name"),
      grade_avg: n(fd, "grade_avg"),
      grades,
    }),
  );
}

export async function saveTestScore(_prev: ApplicantState, fd: FormData): Promise<ApplicantState> {
  return guarded((uid) =>
    saveTestScoreFor(uid, s(fd, "id"), {
      test: s(fd, "test"),
      test_name: s(fd, "test_name"),
      score: n(fd, "score"),
      sub_scores: s(fd, "sub_scores"),
      taken_on: s(fd, "taken_on"),
      valid_until: s(fd, "valid_until"),
    }),
  );
}

export async function saveEssay(_prev: ApplicantState, fd: FormData): Promise<ApplicantState> {
  return guarded((uid) =>
    saveEssayFor(uid, s(fd, "id"), { title: s(fd, "title") ?? "", tags: fd.getAll("tags").map(String), body: String(fd.get("body") ?? "") }),
  );
}

export async function saveRecommender(_prev: ApplicantState, fd: FormData): Promise<ApplicantState> {
  return guarded((uid) =>
    saveRecommenderFor(uid, s(fd, "id"), {
      name: s(fd, "name") ?? "",
      position: s(fd, "position"),
      contact: s(fd, "contact"),
      status: s(fd, "status"),
      note: s(fd, "note"),
    }),
  );
}

/** One delete action for every list on the page: `what` picks the table. */
export async function deleteApplicantItem(fd: FormData): Promise<void> {
  const del = { test: deleteTestScoreFor, essay: deleteEssayFor, recommender: deleteRecommenderFor, document: deleteDocumentFor }[String(fd.get("what"))];
  if (del) await guarded((uid) => del(uid, fd.get("id")));
}

export async function deleteAllDocuments(_prev: ApplicantState, fd: FormData): Promise<ApplicantState> {
  if (fd.get("confirm") !== "DELETE") return { error: "invalid" };
  return guarded(async (uid) => ((await deleteAllDocumentsFor(uid)) ? { ok: true } : { error: "generic" }));
}

/** Step 1 of a document upload: a one-time signed URL in the user's own folder. */
export async function prepareDocumentUpload(input: { file_name: string; mime_type: string; size: number }) {
  const user = await requireUser();
  if (!(await allow(`upload:${user.id}`, 20, 600))) return { error: "rate" as const };
  return prepareDocumentUploadFor(user.id, input);
}

/** Step 2: record the uploaded file. */
export async function saveDocument(input: { kind: string; title: string; path: string; file_name: string }): Promise<ApplicantState> {
  return guarded((uid) => saveDocumentFor(uid, input));
}

export interface ExtensionKeyState {
  token?: string;
  error?: "tooMany" | "rate" | "pro";
  proUrl?: string | null;
}

/** Chrome extension: a new read-only key, returned once. */
export async function createExtensionKey(_prev: ExtensionKeyState): Promise<ExtensionKeyState> {
  const user = await requireUser();
  if (!isPro(user)) return { error: "pro", proUrl: telegramBotLink("pro") };
  if (!(await allow(`extkey:${user.id}`, 10, 3600))) return { error: "rate" };
  const res = await createExtensionToken(user.id);
  revalidatePath("/[locale]/apply-profile", "page");
  return res;
}

export async function revokeExtensionKey(fd: FormData): Promise<void> {
  const user = await requireUser();
  const id = z.uuid().safeParse(fd.get("id"));
  if (id.success) await revokeExtensionToken(user.id, id.data);
  revalidatePath("/[locale]/apply-profile", "page");
}

export type ReviewState = { text?: string; error?: "disabled" | "tooShort" | "refused" | "failed" | "rate" | "pro"; proUrl?: string | null } | null;

/** Essay helper: feedback on the latest saved version of the student's own essay, 5 a day. */
export async function reviewEssayAction(_prev: ReviewState, fd: FormData): Promise<ReviewState> {
  const user = await requireUser();
  if (!reviewEnabled()) return { error: "disabled" };
  if (!isPro(user)) return { error: "pro", proUrl: telegramBotLink("pro") };
  const { data } = await db().from("essay_versions").select("body").eq("essay_id", String(fd.get("id") ?? "")).eq("user_id", user.id).order("created_at", { ascending: false }).limit(1).maybeSingle();
  if (!data) return { error: "failed" };
  if (!(await allow(`essay_review:${user.id}`, 5, 86_400))) return { error: "rate" };
  const r = await reviewEssay(data.body as string, String(fd.get("question") ?? "").trim() || null, user.language);
  return r.ok ? { text: r.text } : { error: r.error };
}
