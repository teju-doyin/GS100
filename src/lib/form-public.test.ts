/**
 * The browser-safe copy of the form (src/content/form-public.json) must be
 * up to date with docs/form-content.json and must hold nothing reviewers
 * or the report use: no spectrum labels, codes or descriptions, and no
 * review anchors or criteria.
 */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import form from "../../docs/form-content.json";
import { publicFormText } from "../../scripts/form-public.mjs";

const text = readFileSync(new URL("../content/form-public.json", import.meta.url), "utf8");

/** Every string under a JSON value. */
function strings(value: unknown): string[] {
  if (typeof value === "string") return [value];
  if (Array.isArray(value)) return value.flatMap(strings);
  if (value && typeof value === "object") return Object.values(value).flatMap(strings);
  return [];
}

describe("form-public.json", () => {
  it("is up to date with docs/form-content.json (run: node scripts/form-public.mjs)", () => {
    expect(text.replace(/\r\n/g, "\n")).toBe(publicFormText(form));
  });

  it("has no spectrum, review anchors or team notes", () => {
    expect(text).not.toMatch(/"(spectrum|reviewAnchors|reviewCriterion|showSpectrumLabels|source|rules)"/);
  });

  it("contains no spectrum level text", () => {
    for (const level of form.spectrum.levels) {
      expect(text).not.toContain(level.label);
      expect(text).not.toContain(level.description);
    }
  });

  it("contains no review anchor text", () => {
    const anchors = strings(form.reviewAnchors).filter((s) => s.length > 3);
    expect(anchors.length).toBeGreaterThan(0);
    for (const anchor of anchors) expect(text).not.toContain(anchor);
  });

  it("keeps everything applicants answer", () => {
    const pub = JSON.parse(text);
    expect(pub.categories.map((c: { code: string }) => c.code)).toEqual(["C1", "C2", "C3", "C4", "C5"]);
    expect(pub.partA).toEqual(form.partA);
    expect(pub.starExample).toEqual(form.starExample);
    const stand = pub.categories[1].subSteps.find((s: { key: string }) => s.key === "stand");
    expect(stand.fields[0].options.map((o: object) => Object.keys(o))).toEqual([
      ["value", "label"],
      ["value", "label"],
      ["value", "label"],
      ["value", "label"],
    ]);
  });
});
