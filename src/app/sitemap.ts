import type { MetadataRoute } from "next";
import { LOCALES } from "@/lib/constants";
import { publicSlugs } from "@/lib/opportunities";
import { siteUrl } from "@/lib/site";

// Rendered on request (no database access at build time).
export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = siteUrl();
  const entry = (path: string, lastModified?: string): MetadataRoute.Sitemap[number] => ({
    url: `${base}/uz${path}`,
    lastModified,
    alternates: { languages: Object.fromEntries(LOCALES.map((l) => [l, `${base}/${l}${path}`])) },
  });
  const pages = ["", "/catalog", "/calendar", "/suggest", "/privacy"].map((p) => entry(p));
  const opps = (await publicSlugs()).map((o) => entry(`/opportunities/${o.slug}`, o.updated_at));
  return [...pages, ...opps];
}
