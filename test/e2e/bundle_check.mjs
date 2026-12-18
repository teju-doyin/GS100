// Checks the production build's browser scripts (.next/static) for text the
// browser must never receive: spectrum level labels and descriptions, the
// reviewers' anchors (decision 9, PRD 4.4), and the Gender Spectrum report's
// level text (docs/report-content.json). The report is filled in on the
// server and arrives in the submit response, one applicant's level only. Browser code reads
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
const report = JSON.parse(readFileSync(new URL("docs/report-content.json", root), "utf8"));
const staticDir = fileURLToPath(new URL(".next/static/", root));

const anchors = [];
(function collect(v) {
  if (typeof v === "string") anchors.push(v);
  else if (v && typeof v === "object") Object.values(v).forEach(collect);
})(form.reviewAnchors.criteria);
const levelText = [];
(function collect(v) {
  if (typeof v === "string") levelText.push(v);
  else if (v && typeof v === "object") Object.values(v).forEach(collect);
})(report.levels);
// Short placeholders such as "[TBC: step 1]" are too generic to search for.
const levelTextLong = [...new Set(levelText.filter((s) => s.length >= 20))];
const FORBIDDEN = [
  "Gender Negative",
  "Gender Strategic",
  ...form.spectrum.levels.flatMap((l) => [l.label, l.description]),
  ...anchors.filter((s) => s.length > 3),
  ...levelTextLong,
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
check(
  levelTextLong.every((s) => !found.has(s)),
  `no report level text in the browser scripts (${levelTextLong.length} strings)`,
);
check(found.size === 0, `no spectrum or review text at all${found.size ? `: ${[...found].map(([f, p]) => `"${f}" in ${p}`).join("; ")}` : ""}`);
// The Supabase secret key must never reach the browser. supabase-js itself
// contains the bare prefix "sb_secret_" (it recognises the key format), so
// look for a prefix followed by key characters. If SUPABASE_SECRET_KEY is in
// the environment, also look for its exact value.
const secretShape = /sb_secret_[A-Za-z0-9_-]{8,}/;
const secretValue = process.env.SUPABASE_SECRET_KEY?.trim() || null;
const leaks = scripts.filter((p) => {
  const text = readFileSync(p, "utf8");
  return secretShape.test(text) || (secretValue !== null && text.includes(secretValue));
});
check(leaks.length === 0, `no Supabase secret key in the browser scripts${leaks.length ? `: ${leaks.join("; ")}` : ""}`);
check(
  !Object.keys(process.env).some((k) => k.startsWith("NEXT_PUBLIC_") && /SECRET|SERVICE_ROLE/.test(k)),
  "no NEXT_PUBLIC_ variable is named like a secret",
);
if (secretValue === null) console.log("INFO  SUPABASE_SECRET_KEY not set here: checked the key shape only");

// The check itself would pass on an empty search: prove it can see form text.
check(
  scripts.some((p) => readFileSync(p, "utf8").includes(form.starExample.S)),
  "sanity: applicant-facing form text (the STAR example) is found in the scripts",
);
finish();
