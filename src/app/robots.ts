import type { MetadataRoute } from "next";
import { siteUrl } from "@/lib/config";

/**
 * PRD 9.5.2: crawling allowed everywhere, so search engines can see each
 * page's noindex (application pages are never blocked here). Points to the
 * sitemap once the canonical site URL is set (NEXT_PUBLIC_SITE_URL, [TBC]):
 * the Sitemap line must be an absolute URL.
 */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/" },
    ...(siteUrl && { sitemap: new URL("/sitemap.xml", siteUrl).toString() }),
  };
}
