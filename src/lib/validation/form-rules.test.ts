/**
 * The submit function validates with the rules stored in public.form_rules
 * (PRD 5.8). The latest migration that writes them must hold exactly the
 * rules of docs/form-content.json, as scripts/form-rules.mjs extracts them.
 * When this fails, the form's rules changed: add a migration that updates
 * public.form_rules (see scripts/form-rules.mjs).
 */
import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import form from "../../../docs/form-content.json";
import { formRules } from "../../../scripts/form-rules.mjs";

const dir = new URL("../../../supabase/migrations/", import.meta.url);

function latestRules(): unknown {
  const files = readdirSync(dir).filter((f) => f.endsWith(".sql")).sort();
  for (const f of files.reverse()) {
    const m = /\$rules\$([\s\S]*?)\$rules\$/.exec(readFileSync(new URL(f, dir), "utf8"));
    if (m) return JSON.parse(m[1]);
  }
  throw new Error("No migration writes public.form_rules");
}

describe("public.form_rules matches docs/form-content.json", () => {
  it("the latest migration's rules equal the JSON's rules", () => {
    expect(latestRules()).toEqual(formRules(form));
  });

  it("holds rules only: no wording, spectrum or review anchors", () => {
    const text = JSON.stringify(formRules(form));
    expect(text).not.toMatch(/"(label|helper|prompt|reviewCriterion|spectrum|note)"/);
    expect(text).not.toContain("Gender Strategic");
  });

  it("covers every field of steps 1 to 10", () => {
    const r = formRules(form);
    expect(r.sections.A.map((f: { id: string }) => f.id)).toContain("a_contact_email");
    expect(r.sections.declarations).toHaveLength(7);
    expect(Object.keys(r.categories)).toEqual(["C1", "C2", "C3", "C4", "C5"]);
    expect(r.categories.C3.facts.find((f: { code: string }) => f.code === "C3.2").lte).toBe("C3.1");
    expect(r.steps).toMatchObject({ A: 1, C1: 3, C5: 7, declarations: 10, review: 11 });
  });
});
