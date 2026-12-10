import { type NextRequest, NextResponse } from "next/server";
import { getTranslations } from "next-intl/server";
import { getCurrentUser } from "@/lib/auth/session";
import { BRAND } from "@/lib/brand";
import { LOCALES } from "@/lib/constants";
import { formatDate } from "@/lib/format";
import { renderPortfolioPdf } from "@/lib/pdf/portfolio";
import { achievementsOf } from "@/lib/portfolio";
import { allow } from "@/lib/rate-limit";
import { todayInTashkent } from "@/lib/schemas/common";
import type { Locale } from "@/lib/types";

export const runtime = "nodejs";

export async function GET(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return new NextResponse("Unauthorized", { status: 401 });
  if (!(await allow(`pdf:${user.id}`, 10, 600))) return new NextResponse("Too many requests", { status: 429 });

  const raw = req.nextUrl.searchParams.get("locale") ?? user.language;
  const locale = ((LOCALES as readonly string[]).includes(raw) ? raw : "uz") as Locale;
  const t = await getTranslations({ locale });
  const items = await achievementsOf(user.id);

  const pdf = await renderPortfolioPdf(user, items, {
    heading: t("portfolio.pdfTitle"),
    subtitle: [user.grade ? t("catalog.gradeN", { grade: user.grade }) : null, user.region ? t(`region.${user.region}`) : null].filter(Boolean).join(" · "),
    footer: t("portfolio.pdfGenerated", { brand: BRAND, date: formatDate(todayInTashkent(), locale) }),
    meta: (a) => [t(`achievementType.${a.type}`), a.level ? t(`level.${a.level}`) : null, a.date ? formatDate(a.date, locale) : null].filter(Boolean).join(" · "),
  });

  return new NextResponse(new Uint8Array(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="portfolio.pdf"`,
      "Cache-Control": "private, no-store",
    },
  });
}
