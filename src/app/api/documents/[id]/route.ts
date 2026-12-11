import { type NextRequest, NextResponse } from "next/server";
import { documentUrlFor } from "@/lib/applicant";
import { getCurrentUser } from "@/lib/auth/session";

/** Owner-only: redirect to a 5-minute signed URL of an application document. */
export async function GET(_req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const user = await getCurrentUser();
  const url = user ? await documentUrlFor(user.id, id) : null;
  if (!url) return new NextResponse("Not found", { status: 404 });
  return NextResponse.redirect(url, { headers: { "Cache-Control": "no-store" } });
}
