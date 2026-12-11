"use server";

import { getLocale } from "next-intl/server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getBot } from "@/bot/bot";
import { notifyUser } from "@/bot/notify";
import { requireAdmin, requireUser } from "@/lib/auth/guard";
import { allow } from "@/lib/rate-limit";
import { answerRequest, closePost, createPost, report, resolveReport, sendRequest } from "@/lib/teams";

const str = (fd: FormData, k: string) => String(fd.get(k) ?? "");
const notify = async (userId: string | null, key: "bot.teamRequest" | "bot.teamAccepted") => {
  if (userId && process.env.TELEGRAM_BOT_TOKEN) await notifyUser(getBot().api, userId, key, "/teams").catch(() => undefined);
};

export async function createPostAction(fd: FormData): Promise<void> {
  const user = await requireUser();
  const locale = await getLocale();
  const ok =
    (await allow(`team_post:${user.id}`, 5, 86_400)) &&
    (await createPost(user.id, {
      opportunity_slug: str(fd, "opportunity_slug"),
      kind: str(fd, "kind"),
      role: str(fd, "role"),
      grade: str(fd, "grade"),
      city: str(fd, "city"),
      online: fd.get("online") === "on",
      description: str(fd, "description"),
    }));
  redirect(`/${locale}/teams?${ok ? "posted=1" : "error=1"}`);
}

export async function requestAction(fd: FormData): Promise<void> {
  const user = await requireUser();
  if (!(await allow(`team_req:${user.id}`, 20, 86_400))) return;
  await notify(await sendRequest(user.id, { post_id: str(fd, "post_id"), message: str(fd, "message") }), "bot.teamRequest");
  revalidatePath("/[locale]/teams", "page");
}

export async function answerRequestAction(fd: FormData): Promise<void> {
  const user = await requireUser();
  const accept = fd.get("accept") === "1";
  const to = await answerRequest(user.id, str(fd, "id"), accept);
  if (accept) await notify(to, "bot.teamAccepted");
  revalidatePath("/[locale]/teams", "page");
}

export async function closePostAction(fd: FormData): Promise<void> {
  const user = await requireUser();
  await closePost(user.id, str(fd, "id"));
  revalidatePath("/[locale]/teams", "page");
}

export async function reportAction(fd: FormData): Promise<void> {
  const user = await requireUser();
  if (await allow(`report:${user.id}`, 20, 86_400)) await report(user.id, { target_kind: str(fd, "target_kind"), target_id: str(fd, "target_id"), reason: str(fd, "reason") });
  revalidatePath("/[locale]/teams", "page");
}

export async function resolveReportAction(fd: FormData): Promise<void> {
  await requireAdmin();
  await resolveReport(str(fd, "id"), fd.get("hide") === "1");
  revalidatePath("/[locale]", "layout");
}
