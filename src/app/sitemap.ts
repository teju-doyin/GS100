import type { MetadataRoute } from "next";
import { siteUrl } from "@/lib/config";
import { indexingOn } from "@/lib/indexing";

/**
 * PRD 9.5.2: indexed pages only, which today is the landing page. Legal
 * pages join it if they are hosted on the portal (OPEN). Empty until the
 * canonical site URL is set (NEXT_PUBLIC_SITE_URL, [TBC]): sitemap URLs
 * must be absolute and on the canonical domain. Also empty unless
 * SITE_INDEXING is "on" (src/lib/indexing.ts).
 */
export default function sitemap(): MetadataRoute.Sitemap {
  return siteUrl && indexingOn() ? [{ url: new URL("/apply", siteUrl).toString() }] : [];
}
