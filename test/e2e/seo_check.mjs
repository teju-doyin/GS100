// Search, sharing and indexing check (PRD 9.5), over plain HTTP as a crawler
// sees the site (no JavaScript):
//   - "/" redirects to /apply with a 302 (9.5.1)
//   - robots.txt allows crawling, blocks nothing, and names the sitemap when
//     the canonical URL is set; sitemap.xml lists /apply only (9.5.2)
//   - /apply is indexable only when SITE_INDEXING=on (set it for this script
//     too); otherwise /apply is noindex and the sitemap is empty. Every other
//     page and route says noindex, by header and (pages) meta tag; the
//     confirmation page is no-store (9.5.2)
//   - /apply metadata from config: title, description, Open Graph, Twitter,
//     lang en-GB, canonical when the site URL is set, JSON-LD (9.5.4, 9.5.5)
//   - the key facts are in the server HTML (9.5.3)
// Usage (app running on BASE_URL): node test/e2e/seo_check.mjs
// Run it against `npm run build && npm start` too: dev and production differ.
import { BASE, FORM, check, finish } from "./lib/browser.mjs";

const get = (p, init = {}) => fetch(`${BASE}${p}`, { redirect: "manual", ...init });
const meta = (html, attr, name) =>
  html.match(new RegExp(`<meta[^>]*${attr}="${name.replace(/[.:]/g, "\\$&")}"[^>]*content="([^"]*)"`))?.[1] ??
  html.match(new RegExp(`<meta[^>]*content="([^"]*)"[^>]*${attr}="${name.replace(/[.:]/g, "\\$&")}"`))?.[1] ??
  null;
const decode = (s) => s?.replace(/&amp;/g, "&").replace(/&#x27;|&#39;/g, "'").replace(/&quot;/g, '"');
const noindexHeader = (r) => /noindex/.test(r.headers.get("x-robots-tag") ?? "");

try {
  // --- / and /apply ----------------------------------------------------------------
  const root = await get("/");
  check(root.status === 302 && new URL(root.headers.get("location"), BASE).pathname === "/apply", `"/" redirects to /apply with 302 (${root.status})`);

  const apply = await get("/apply");
  const html = await apply.text();
  // SITE_INDEXING must be the value the server was built with.
  const indexing = process.env.SITE_INDEXING?.trim() === "on";
  const applyNoindexMeta = /<meta[^>]*name="robots"[^>]*noindex/.test(html);
  if (indexing) {
    check(apply.status === 200 && !noindexHeader(apply) && !applyNoindexMeta, "SITE_INDEXING=on: /apply 200, indexable (no noindex header or meta)");
  } else {
    console.log("NOTE  SITE_INDEXING is not \"on\": every page, /apply included, must be noindex");
    check(apply.status === 200 && noindexHeader(apply) && applyNoindexMeta, "SITE_INDEXING not on: /apply 200 with noindex header and meta");
  }
  check(/<html[^>]*lang="en-GB"/.test(html), "/apply: <html lang=\"en-GB\">, no hreflang");
  check(!/hreflang/.test(html), "/apply: no hreflang tags");
  const title = decode(html.match(/<title>([^<]*)<\/title>/)?.[1]);
  check(title === FORM.config.programmeName, `/apply: title from config ("${title}")`);
  const description = decode(meta(html, "name", "description"));
  check(Boolean(description), "/apply: meta description");
  check(
    decode(meta(html, "property", "og:title")) === title &&
      decode(meta(html, "property", "og:description")) === description &&
      meta(html, "property", "og:locale") === "en_GB" &&
      decode(meta(html, "property", "og:site_name")) === FORM.config.programmeName &&
      meta(html, "property", "og:type") === "website",
    "/apply: Open Graph title, description, locale en_GB, site name, type",
  );
  check(meta(html, "name", "twitter:card") === "summary_large_image", "/apply: twitter:card summary_large_image");
  const canonical = html.match(/<link[^>]*rel="canonical"[^>]*href="([^"]*)"/)?.[1] ?? null;

  // robots.txt and the sitemap: the canonical site URL decides both.
  const robots = await get("/robots.txt");
  const robotsText = await robots.text();
  const sitemapLine = robotsText.match(/^Sitemap:\s*(\S+)/im)?.[1] ?? null;
  check(robots.status === 200 && /User-Agent:\s*\*/i.test(robotsText) && /Allow:\s*\/\s*$/im.test(robotsText), "robots.txt: allows crawling");
  check(!/Disallow:\s*\/\S/i.test(robotsText), "robots.txt: blocks nothing (noindex pages must stay crawlable)");
  const sitemap = await get("/sitemap.xml");
  const xml = await sitemap.text();
  const locs = [...xml.matchAll(/<loc>([^<]*)<\/loc>/g)].map((m) => m[1]);
  check(sitemap.status === 200 && /<urlset/.test(xml), "sitemap.xml: served");
  if (canonical) {
    const site = new URL(canonical).origin;
    check(canonical === `${site}/apply`, `/apply: canonical ${canonical}`);
    check(decode(meta(html, "property", "og:url")) === canonical, "/apply: og:url is the canonical URL");
    check(sitemapLine === `${site}/sitemap.xml`, `robots.txt names the sitemap (${sitemapLine})`);
    if (indexing) check(locs.length === 1 && locs[0] === `${site}/apply`, `sitemap.xml lists /apply only (${locs.join(", ")})`);
    else check(locs.length === 0, `SITE_INDEXING not on: sitemap.xml is empty (${locs.join(", ")})`);
  } else {
    console.log("NOTE  NEXT_PUBLIC_SITE_URL is not set ([TBC] domain): no canonical, og:url or Sitemap line, and an empty sitemap");
    check(!meta(html, "property", "og:url") && sitemapLine === null && locs.length === 0, "no site URL: no og:url, no Sitemap line, empty sitemap (no invented domain)");
  }

  // JSON-LD (9.5.5)
  const ld = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((m) => JSON.parse(m[1]));
  const graph = ld.flatMap((x) => x["@graph"] ?? [x]);
  check(
    graph.some((x) => x["@type"] === "WebSite" && x.name === FORM.config.programmeName) && graph.some((x) => x["@type"] === "Organization" && x.name === "Alitheia Capital"),
    "/apply: JSON-LD WebSite (programme name) and Organization (Alitheia Capital)",
  );
  check(!graph.some((x) => x["@type"] === "FAQPage" || x["@type"] === "Event"), "/apply: no FAQPage or Event markup");

  // Key facts in the server HTML (9.5.3)
  const text = html.replace(/<script[\s\S]*?<\/script>/g, " ").replace(/<[^>]+>/g, " ");
  // The Overview card (PRD 4.1) carries organiser, location, size, categories and entry.
  const missing = [
    FORM.config.programmeName,
    "Alitheia Capital",
    "United Kingdom",
    "5 to 250 employees",
    "Five. Enter one to five",
    ...FORM.categories.map((c) => c.title),
  ].filter(
    (f) => !decode(text).includes(f),
  );
  check(/<a[^>]*href="#main-content"[^>]*>Skip to main content<\/a>/.test(html) && /<main[^>]*id="main-content"/.test(html), "/apply: \"Skip to main content\" link and its target in the HTML");
  check(missing.length === 0, `/apply: key facts in the HTML without JavaScript${missing.length ? `; missing: ${missing.join(", ")}` : ""}`);

  // --- Everything else: noindex ------------------------------------------------------------
  for (const p of ["/apply/start", "/apply/step/1", "/apply/step/4/star", "/apply/review", "/apply/submitted"]) {
    const r = await get(p);
    const body = await r.text();
    check(noindexHeader(r), `${p}: X-Robots-Tag noindex (${r.status})`);
    if (r.status === 200) check(/<meta[^>]*name="robots"[^>]*noindex/.test(body), `${p}: robots meta noindex`);
  }
  const submitted = await get("/apply/submitted");
  check(submitted.headers.get("cache-control") === "no-store", "/apply/submitted: Cache-Control no-store");
  const cron = await get("/api/cron/cleanup-drafts");
  check(noindexHeader(cron) && cron.status === 401, `/api/cron/cleanup-drafts: noindex, refuses without the secret (${cron.status})`);
  const dev = await get("/dev/components");
  check(dev.status === 404, `/dev/components is gone (${dev.status})`);
} catch (err) {
  check(false, `script error: ${err.message}`);
}
finish();
