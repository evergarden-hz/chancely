import { type NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth/session";
import { PROOF_BUCKET } from "@/lib/constants";
import { db } from "@/lib/db/client";

/** Owner-only: redirect to a 5-minute signed URL of the proof file. */
export async function GET(_req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const user = await getCurrentUser();
  if (!user || !z.uuid().safeParse(id).success) return new NextResponse("Not found", { status: 404 });
  const { data } = await db().from("achievements").select("proof_file_path, proof_file_name").eq("id", id).eq("user_id", user.id).maybeSingle();
  if (!data?.proof_file_path) return new NextResponse("Not found", { status: 404 });
  const { data: signed } = await db().storage.from(PROOF_BUCKET).createSignedUrl(data.proof_file_path, 300, { download: data.proof_file_name ?? true });
  if (!signed) return new NextResponse("Not found", { status: 404 });
  return NextResponse.redirect(signed.signedUrl, { headers: { "Cache-Control": "no-store" } });
}
