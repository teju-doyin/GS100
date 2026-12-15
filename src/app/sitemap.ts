import type { MetadataRoute } from "next";
import { siteUrl } from "@/lib/config";

/**
 * PRD 9.5.2: indexed pages only, which today is the landing page. Legal
 * pages join it if they are hosted on the portal (OPEN). Empty until the
 * canonical site URL is set (NEXT_PUBLIC_SITE_URL, [TBC]): sitemap URLs
 * must be absolute and on the canonical domain.
 */
export default function sitemap(): MetadataRoute.Sitemap {
  return siteUrl ? [{ url: new URL("/apply", siteUrl).toString() }] : [];
}
