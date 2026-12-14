// Checks the production build's browser scripts (.next/static) for text the
// browser must never receive: spectrum level labels and descriptions, and
// the reviewers' anchors (decision 9, PRD 4.4). Browser code reads
// src/content/form-public.json (scripts/form-public.mjs), never the full
// docs/form-content.json.
//
// The landing page shows the spectrum levels on purpose, but it renders
// them on the server: they are in its HTML, not in any script file.
//
// Usage (from the repo, after `npm run build`):
//   node test/e2e/bundle_check.mjs
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { check, finish } from "./lib/browser.mjs";

const root = new URL("../../", import.meta.url);
const form = JSON.parse(readFileSync(new URL("docs/form-content.json", root), "utf8"));
const staticDir = fileURLToPath(new URL(".next/static/", root));

const anchors = [];
(function collect(v) {
  if (typeof v === "string") anchors.push(v);
  else if (v && typeof v === "object") Object.values(v).forEach(collect);
})(form.reviewAnchors.criteria);
const FORBIDDEN = [
  "Gender Negative",
  "Gender Strategic",
  ...form.spectrum.levels.flatMap((l) => [l.label, l.description]),
  ...anchors.filter((s) => s.length > 3),
];

function files(dir) {
  return readdirSync(dir).flatMap((name) => {
    const p = join(dir, name);
    return statSync(p).isDirectory() ? files(p) : [p];
  });
}

let scripts = [];
try {
  scripts = files(staticDir).filter((p) => /\.(js|mjs)$/.test(p));
} catch {
  // reported below
}
check(scripts.length > 0, `a production build exists (.next/static has ${scripts.length} script files; run npm run build first)`);

const found = new Map();
for (const p of scripts) {
  const text = readFileSync(p, "utf8");
  for (const f of FORBIDDEN) if (text.includes(f)) found.set(f, p);
}
check(!found.has("Gender Negative"), "no \"Gender Negative\" in the browser scripts");
check(!found.has("Gender Strategic"), "no \"Gender Strategic\" in the browser scripts");
check(
  anchors.every((a) => !found.has(a)),
  `no review anchor text in the browser scripts (${anchors.length} anchors)`,
);
check(found.size === 0, `no spectrum or review text at all${found.size ? `: ${[...found].map(([f, p]) => `"${f}" in ${p}`).join("; ")}` : ""}`);
// The check itself would pass on an empty search: prove it can see form text.
check(
  scripts.some((p) => readFileSync(p, "utf8").includes(form.starExample.S)),
  "sanity: applicant-facing form text (the STAR example) is found in the scripts",
);
finish();
