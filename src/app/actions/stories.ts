"use server";

import { getLocale } from "next-intl/server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin, requireUser } from "@/lib/auth/guard";
import { allow } from "@/lib/rate-limit";
import { answerQuestion, askQuestion, deleteStory, moderateQuestion, moderateStory, submitStory } from "@/lib/stories";

const str = (fd: FormData, k: string) => String(fd.get(k) ?? "");

export async function submitStoryAction(fd: FormData): Promise<void> {
  const user = await requireUser();
  const locale = await getLocale();
  const ok =
    (await allow(`story:${user.id}`, 5, 86_400)) &&
    (await submitStory(user.id, {
      opportunity_slug: str(fd, "opportunity_slug"),
      outcome: str(fd, "outcome"),
      year: str(fd, "year"),
      scores: str(fd, "scores"),
      essay: str(fd, "essay"),
      mistakes: str(fd, "mistakes"),
      advice: str(fd, "advice"),
      show_name: fd.get("show_name") === "on",
      display_name: str(fd, "display_name"),
      consent: fd.get("consent") === "on",
    }));
  redirect(`/${locale}/stories?${ok ? "sent=1" : "error=1"}`);
}

export async function deleteStoryAction(fd: FormData): Promise<void> {
  const user = await requireUser();
  await deleteStory(user.id, str(fd, "id"));
  revalidatePath("/[locale]/stories", "page");
}

export async function askAction(fd: FormData): Promise<void> {
  const user = await requireUser();
  const ok = (await allow(`ask:${user.id}`, 5, 86_400)) && (await askQuestion(user.id, { story_id: str(fd, "story_id"), question: str(fd, "question") }));
  const back = str(fd, "back");
  redirect(`${back.startsWith("/") ? back : "/"}${back.includes("?") ? "&" : "?"}asked=${ok ? 1 : 0}`);
}

export async function answerAction(fd: FormData): Promise<void> {
  const user = await requireUser();
  if (await allow(`act:${user.id}`, 60, 60)) await answerQuestion(user.id, { id: str(fd, "id"), answer: str(fd, "answer") });
  revalidatePath("/[locale]/stories", "page");
}

export async function moderateAction(fd: FormData): Promise<void> {
  await requireAdmin();
  const approve = fd.get("approve") === "1";
  if (fd.get("kind") === "story") await moderateStory(str(fd, "id"), approve, str(fd, "note").slice(0, 500) || null);
  else await moderateQuestion(str(fd, "id"), approve);
  revalidatePath("/[locale]", "layout");
}
