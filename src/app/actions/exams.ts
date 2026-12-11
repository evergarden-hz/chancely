"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin, requireUser } from "@/lib/auth/guard";
import { changeExamPlan, changeExams, ExamAdminInput, ExamPlanInput } from "@/lib/exams-view";
import { allow } from "@/lib/rate-limit";

const fields = (fd: FormData) =>
  Object.fromEntries([...fd.entries()].filter(([k, v]) => !k.startsWith("$") && String(v).trim() !== "").map(([k, v]) => [k, String(v).trim()]));

/** The student's exam plan: action = plan | registered | remove. */
export async function examPlan(fd: FormData): Promise<void> {
  const user = await requireUser();
  if (!(await allow(`act:${user.id}`, 120, 60))) return;
  const raw = fields(fd);
  // One select holds both kinds of choice: "s:<session id>" or "own" + the date field.
  if (raw.pick?.startsWith("s:")) raw.session_id = raw.pick.slice(2);
  if (raw.pick !== "own") delete raw.own_date;
  delete raw.pick;
  const input = ExamPlanInput.safeParse(raw.action === "registered" ? { ...raw, registered: raw.registered === "1" } : raw);
  if (input.success) await changeExamPlan(user.id, input.data);
  revalidatePath("/[locale]/exams", "page");
}

/** Admin: mark an exam checked, add or delete a session. */
export async function examAdmin(fd: FormData): Promise<void> {
  const admin = await requireAdmin();
  if (!(await allow(`admin:${admin.id}`, 300, 60))) return;
  const input = ExamAdminInput.safeParse(fields(fd));
  if (input.success) await changeExams(input.data);
  revalidatePath("/[locale]/admin", "page");
  revalidatePath("/[locale]/exams", "page");
}
