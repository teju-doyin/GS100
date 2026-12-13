import { describe, expect, it } from "vitest";
import { pickRendered, RENDERED, renderedKeys, validateRendered } from "./rendered";
import { validFigures } from "./test-fixtures";
import form from "../../../docs/form-content.json";

type Rendered = typeof RENDERED;
const withA = (ids: string[]): Rendered => ({ ...RENDERED, sections: { ...RENDERED.sections, A: ids } });
const withFacts: Rendered = { ...RENDERED, categories: { ...RENDERED.categories, facts: true } };

describe("validateRendered: placeholder steps (nothing rendered yet)", () => {
  it("every step not built yet passes with no values", () => {
    for (let step = 3; step <= 11; step++) expect(validateRendered({ step, sub: step <= 7 ? "facts" : null }, {})).toEqual({});
  });
  it("refuses any value for a field the page does not render", () => {
    expect(validateRendered({ step: 8, sub: null }, { d_anything_else: "X" })).toEqual({ d_anything_else: "unknown_field" });
    expect(validateRendered({ step: 1, sub: null }, { b1_risks: [] }).b1_risks).toBe("unknown_field");
    expect(validateRendered({ step: 4, sub: "star" }, { star_task: "x" })).toEqual({ star_task: "unknown_field" });
  });
});

describe("RENDERED: steps 1 and 2 are built", () => {
  const ids = (part: "partA" | "partB") =>
    form[part].fields.flatMap((f) => ("fields" in f && f.fields ? f.fields.map((c) => c.id) : [f.id]));

  it("lists every Part A and Part B field id from form-content.json, in order", () => {
    expect(RENDERED.sections.A).toEqual(ids("partA"));
    expect(RENDERED.sections.B).toEqual(ids("partB"));
  });

  it("an empty step 1 reports every required field", () => {
    const errors = validateRendered({ step: 1, sub: null }, {});
    expect(Object.keys(errors).sort()).toEqual(ids("partA").filter((id) => id !== "a_nominated_by").sort());
    expect(errors.a_eligible).toBe("must_be_true");
  });

  it("step 2: B1 needs a tick; B2 not required when only None identified; B3 follow-up only when Yes", () => {
    const loc = { step: 2, sub: null };
    expect(validateRendered(loc, {})).toEqual({ b1_risks: "min_selected", b2_mitigation: "required", b3_complaint: "required" });
    expect(validateRendered(loc, { b1_risks: ["none_identified"], b3_complaint: "no" })).toEqual({});
    expect(validateRendered(loc, { b1_risks: ["none_identified", "other"], b3_complaint: "no" }).b1_risks).toBe("exclusive");
    expect(validateRendered(loc, { b1_risks: ["none_identified"], b3_complaint: "yes" })).toEqual({ b3_change: "required" });
  });
});

describe("validateRendered: once fields are rendered, the shared rules apply", () => {
  const loc = { step: 1, sub: null };

  it("checks only the rendered fields of the step", () => {
    const r = withA(["a_business_name"]);
    expect(validateRendered(loc, {}, r)).toEqual({ a_business_name: "required" });
    expect(validateRendered(loc, { a_business_name: "Kestrel Ltd" }, r)).toEqual({});
  });

  it("still refuses keys outside the rendered set", () => {
    const r = withA(["a_business_name"]);
    expect(validateRendered(loc, { a_business_name: "K", a_website: "x" }, r)).toEqual({ a_website: "unknown_field" });
  });

  it("uses the category sub-step schema when a sub-step is built", () => {
    const facts = { step: 4, sub: "facts" as const };
    expect(validateRendered(facts, { figures: validFigures("C2") }, withFacts)).toEqual({});
    const errors = validateRendered(facts, { figures: {} }, withFacts);
    expect(Object.values(errors)).toContain("required");
  });

  it("renderedKeys and pickRendered follow the same registry", () => {
    const r = withA(["a_business_name", "a_website"]);
    expect(renderedKeys(loc, r)).toEqual(["a_business_name", "a_website"]);
    expect(pickRendered(loc, { a_business_name: "K", other: 1 }, r)).toEqual({ a_business_name: "K", a_website: null });
    expect(renderedKeys({ step: 4, sub: "facts" }, withFacts)).toEqual(["figures"]);
  });
});
