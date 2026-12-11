import type { MetadataRoute } from "next";
import { siteUrl } from "@/lib/site";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/", disallow: ["/api/", "/tma", "/*/admin", "/*/profile", "/*/tracker", "/*/portfolio", "/*/login"] },
    sitemap: `${siteUrl()}/sitemap.xml`,
  };
}
