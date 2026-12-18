/**
 * Search indexing switch (PRD 9.5.2). Only SITE_INDEXING=on lets search
 * engines index /apply. Anything else, including unset, means every page
 * (/apply too) sends noindex and the sitemap is empty, so a test site never
 * appears in search results. robots.txt still blocks nothing, so crawlers can
 * see the noindex.
 *
 * Read at build time (headers, metadata and the sitemap are built then):
 * redeploy after changing it. No imports, so next.config.ts can use it.
 */
export function indexingOn(env: Record<string, string | undefined> = process.env): boolean {
  return env.SITE_INDEXING?.trim() === "on";
}
