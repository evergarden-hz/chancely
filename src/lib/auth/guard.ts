import "server-only";
import { getLocale } from "next-intl/server";
import { redirect } from "next/navigation";
import type { AppUser } from "../types";
import { getCurrentUser } from "./session";

/** The signed-in user, or a redirect to the login page (returning here afterwards). */
export async function requireUser(returnTo?: string): Promise<AppUser> {
  const user = await getCurrentUser();
  if (user) return user;
  const locale = await getLocale();
  redirect(`/${locale}/login${returnTo ? `?next=${encodeURIComponent(returnTo)}` : ""}`);
}

export async function requireAdmin(): Promise<AppUser> {
  const user = await requireUser();
  if (user.role !== "admin") {
    const locale = await getLocale();
    redirect(`/${locale}?forbidden=1`);
  }
  return user;
}
