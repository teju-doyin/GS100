/**
 * Writes src/content/form-public.json: the part of docs/form-content.json
 * that applicants need to answer the form, and nothing else.
 *
 * Code that can run in the browser imports form-public.json, never the full
 * form-content.json, so the browser never receives:
 *   - spectrum (level labels such as "Gender Strategic", report rules)
 *   - reviewAnchors (reviewer scoring anchors)
 *   - each STAR field's reviewCriterion
 *   - each "Where you stand" option's spectrum code and the sub-step's
 *     showSpectrumLabels flag (decision 9: no labels while answering)
 *   - meta.source and meta.rules, and keys starting with "_" (notes for the team)
 *
 * Top-level keys are an allowlist: a key added to the JSON later stays out
 * of the browser until it is added here.
 *
 * form-content.json stays the only source of truth. This file is generated
 * on `npm run dev` and `npm run build`; never edit it by hand. A unit test
 * (src/lib/form-public.test.ts) fails if it is out of date.
 *
 * Run: node scripts/form-public.mjs
 */
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const SOURCE = new URL("../docs/form-content.json", import.meta.url);
export const TARGET = new URL("../src/content/form-public.json", import.meta.url);

/** Top-level keys the browser may receive. */
const KEEP = [
  "config",
  "steps",
  "partA",
  "partB",
  "categories",
  "partD",
  "partE",
  "declarations",
  "starExample",
  "errorMessages",
  "uiText",
];

/** Keys removed wherever they appear below the top level. */
const DROP = new Set(["reviewCriterion", "showSpectrumLabels", "spectrum"]);

function strip(value) {
  if (Array.isArray(value)) return value.map(strip);
  if (value && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value)
        .filter(([k]) => !DROP.has(k) && !k.startsWith("_"))
        .map(([k, v]) => [k, strip(v)]),
    );
  }
  return value;
}

/** The applicant-facing subset of form-content.json. */
export function publicForm(form) {
  const out = { meta: { name: form.meta.name, version: form.meta.version, generatedFrom: "docs/form-content.json" } };
  for (const key of KEEP) if (key in form) out[key] = strip(form[key]);
  return out;
}

/** The file's exact text, so the test can compare byte for byte. */
export function publicFormText(form) {
  return `${JSON.stringify(publicForm(form), null, 2)}\n`;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const form = JSON.parse(readFileSync(SOURCE, "utf8"));
  writeFileSync(TARGET, publicFormText(form));
  console.log("form-public.json written");
}
