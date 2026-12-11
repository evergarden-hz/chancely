"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin, requireUser } from "@/lib/auth/guard";
import { allow } from "@/lib/rate-limit";
import { saveTrajectory, setEnrollment } from "@/lib/trajectories-view";

/** "Add to my plan" / "Leave" on a trajectory page. */
export async function enrollTrajectory(fd: FormData): Promise<void> {
  const user = await requireUser();
  if (!(await allow(`act:${user.id}`, 60, 60))) return;
  await setEnrollment(user.id, user.grade, String(fd.get("slug") ?? ""), fd.get("on") === "1");
  revalidatePath("/[locale]/trajectories", "layout");
  revalidatePath("/[locale]/tracker", "page");
}

/** Admin: create or update a trajectory from its JSON. */
export async function saveTrajectoryJson(_prev: string | null, fd: FormData): Promise<string | null> {
  const admin = await requireAdmin();
  if (!(await allow(`admin:${admin.id}`, 300, 60))) return "rate limited";
  const err = await saveTrajectory(String(fd.get("json") ?? ""));
  if (!err) revalidatePath("/[locale]/trajectories", "layout");
  return err ?? "ok";
}
