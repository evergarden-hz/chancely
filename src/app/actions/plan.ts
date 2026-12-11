"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth/guard";
import { changeStep, StepInput } from "@/lib/plan-view";
import { allow } from "@/lib/rate-limit";

/** All "My plan" changes come through one form action: action = done | move | add | delete. */
export async function planStep(fd: FormData): Promise<void> {
  const user = await requireUser();
  if (!(await allow(`act:${user.id}`, 120, 60))) return;
  const action = fd.get("action");
  const raw = Object.fromEntries([...fd.entries()].filter(([k]) => !k.startsWith("$")).map(([k, v]) => [k, String(v).trim()]));
  const input = StepInput.safeParse(action === "done" ? { action, id: raw.id, done: raw.done === "1" } : raw);
  if (input.success) await changeStep(user.id, input.data);
  revalidatePath("/[locale]/plan", "page");
  revalidatePath("/[locale]/tracker", "page");
}
