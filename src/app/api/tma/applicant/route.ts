import {
  applicantDataOf,
  citizenshipOptions,
  type ApplicantError,
  deleteAllDocumentsFor,
  deleteDocumentFor,
  deleteEssayFor,
  deleteRecommenderFor,
  deleteTestScoreFor,
  documentUrlFor,
  prepareDocumentUploadFor,
  saveApplicantProfileFor,
  saveDocumentFor,
  saveEssayFor,
  saveRecommenderFor,
  saveTestScoreFor,
} from "@/lib/applicant";
import { formatDate } from "@/lib/format";
import { achievementsOf } from "@/lib/portfolio";
import { allow } from "@/lib/rate-limit";
import { todayInTashkent } from "@/lib/schemas/common";
import { fail, json, readJson, withTmaUser } from "@/lib/tma/route";

export const runtime = "nodejs";

/** "Data for applications" in the Mini App: the same server code as the site's /apply-profile. */
export async function GET(req: Request) {
  return withTmaUser(req, async (user) => {
    const doc = new URL(req.url).searchParams.get("doc");
    if (doc) {
      const url = await documentUrlFor(user.id, doc);
      return url ? json({ url }) : fail("notFound", 404);
    }
    const [data, achievements] = await Promise.all([applicantDataOf(user.id), achievementsOf(user.id)]);
    const iso = data.tests.flatMap((x) => [x.taken_on, x.valid_until]).filter((d): d is string => !!d);
    return json({
      ...data,
      // The version history stays on the site; the app needs only the latest text and the count.
      essays: data.essays.map(({ versions, ...e }) => ({ ...e, versionCount: versions.length })),
      countries: citizenshipOptions(data.profile.citizenship, user.language),
      dates: Object.fromEntries(iso.map((d) => [d, formatDate(d, user.language)])),
      today: todayInTashkent(),
      achievements: achievements.length,
    });
  });
}

type Body = { action?: unknown; id?: unknown; data?: unknown };
type Out = { ok: true } | { error: ApplicantError } | { path: string; token: string } | void | boolean;

const ACTIONS: Record<string, (uid: string, b: Body) => Promise<Out>> = {
  profile: (uid, b) => saveApplicantProfileFor(uid, b.data),
  test: (uid, b) => saveTestScoreFor(uid, b.id, b.data),
  essay: (uid, b) => saveEssayFor(uid, b.id, b.data),
  recommender: (uid, b) => saveRecommenderFor(uid, b.id, b.data),
  document: (uid, b) => saveDocumentFor(uid, b.data),
  upload: async (uid, b) => ((await allow(`upload:${uid}`, 20, 600)) ? prepareDocumentUploadFor(uid, b.data) : { error: "rate" }),
  deleteTest: (uid, b) => deleteTestScoreFor(uid, b.id),
  deleteEssay: (uid, b) => deleteEssayFor(uid, b.id),
  deleteRecommender: (uid, b) => deleteRecommenderFor(uid, b.id),
  deleteDocument: (uid, b) => deleteDocumentFor(uid, b.id),
  deleteAllDocuments: (uid) => deleteAllDocumentsFor(uid),
};

export async function POST(req: Request) {
  return withTmaUser(
    req,
    async (user) => {
      // Essays can be up to 20 000 characters.
      const b = (await readJson(req, 100_000)) as Body | null;
      const fn = b && typeof b.action === "string" ? ACTIONS[b.action] : undefined;
      if (!b || !fn) return fail("invalid", 400);
      const res = await fn(user.id, b);
      if (res === false) return fail("generic", 500);
      if (res && typeof res === "object" && "error" in res) return json({ error: res.error }, res.error === "generic" ? 500 : res.error === "rate" ? 429 : 400);
      return json(res && typeof res === "object" ? res : { ok: true });
    },
    60,
  );
}
