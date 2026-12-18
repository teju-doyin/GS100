import type { NextConfig } from "next";
import { indexingOn } from "./src/lib/indexing";

/**
 * Search indexing (PRD 9.5.2): only the landing page, /apply, is indexed.
 * Everything else, including the application steps under /apply/..., gets
 * X-Robots-Tag: noindex. Not done in robots.txt, because crawlers must be
 * able to fetch a page to see its noindex.
 *
 * Unless SITE_INDEXING is "on" (src/lib/indexing.ts), every page is
 * noindex, /apply included. Vercel preview and development deployments are
 * noindex everywhere even when it is on. VERCEL_ENV is unset locally.
 */
const vercelEnv = process.env.VERCEL_ENV;
const noindexEverything = !indexingOn() || (vercelEnv !== undefined && vercelEnv !== "production");

const NOINDEX = { key: "X-Robots-Tag", value: "noindex, nofollow" };

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },

  async redirects() {
    return [
      // PRD 9.5.1: temporary (302) until the phase 2 website takes over "/".
      // statusCode, not permanent: false, which would send 307.
      { source: "/", destination: "/apply", statusCode: 302 },
    ];
  },

  async headers() {
    return [
      noindexEverything
        ? { source: "/:path*", headers: [NOINDEX] }
        : // Every path except exactly /apply, robots.txt and sitemap.xml. Add
          // legal pages here if they are hosted on the portal and should be
          // indexed (PRD 9.5.2, OPEN).
          { source: "/:path((?!apply$|robots\\.txt$|sitemap\\.xml$).*)", headers: [NOINDEX] },
    ];
  },
};

export default nextConfig;
