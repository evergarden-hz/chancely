import { type NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { LOCALES } from "@/lib/constants";
import { portfolioPdfFor } from "@/lib/pdf/portfolio";
import { allow } from "@/lib/rate-limit";
import type { Locale } from "@/lib/types";

export const runtime = "nodejs";

export async function GET(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return new NextResponse("Unauthorized", { status: 401 });
  if (!(await allow(`pdf:${user.id}`, 10, 600))) return new NextResponse("Too many requests", { status: 429 });

  const raw = req.nextUrl.searchParams.get("locale") ?? user.language;
  const locale = ((LOCALES as readonly string[]).includes(raw) ? raw : "uz") as Locale;
  const pdf = await portfolioPdfFor(user, locale);

  return new NextResponse(new Uint8Array(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="portfolio.pdf"`,
      "Cache-Control": "private, no-store",
    },
  });
}
