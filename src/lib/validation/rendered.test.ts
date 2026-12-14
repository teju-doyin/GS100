import { describe, expect, it } from "vitest";
import {
  builtSubSteps,
  isCategoryBuilt,
  passingSubSteps,
  pickRendered,
  RENDERED,
  renderedKeys,
  validateRendered,
} from "./rendered";
import { validCategory, validFigures } from "./test-fixtures";
import form from "../../../docs/form-content.json";

type Rendered = typeof RENDERED;
const withA = (ids: string[]): Rendered => ({ ...RENDERED, sections: { ...RENDERED.sections, A: ids } });

describe("validateRendered: placeholder steps (nothing rendered yet)", () => {
  it("every step not built yet passes with no values", () => {
    for (const step of [3, 5, 6, 7, 8, 9, 10, 11]) expect(validateRendered({ step, sub: step <= 7 ? "facts" : null }, {})).toEqual({});
  });
  it("refuses any value for a field the page does not render", () => {
    expect(validateRendered({ step: 8, sub: null }, { d_anything_else: "X" })).toEqual({ d_anything_else: "unknown_field" });
    expect(validateRendered({ step: 1, sub: null }, { b1_risks: [] }).b1_risks).toBe("unknown_field");
    expect(validateRendered({ step: 5, sub: "star" }, { star_task: "x" })).toEqual({ star_task: "unknown_field" });
    expect(validateRendered({ step: 3, sub: null }, { entered: false })).toEqual({ entered: "unknown_field" });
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
    expect(validateRendered(facts, { figures: validFigures("C2") })).toEqual({});
    const errors = validateRendered(facts, { figures: {} });
    expect(Object.values(errors)).toContain("required");
  });

  it("renderedKeys and pickRendered follow the same registry", () => {
    const r = withA(["a_business_name", "a_website"]);
    expect(renderedKeys(loc, r)).toEqual(["a_business_name", "a_website"]);
    expect(pickRendered(loc, { a_business_name: "K", other: 1 }, r)).toEqual({ a_business_name: "K", a_website: null });
    expect(renderedKeys({ step: 4, sub: "facts" })).toEqual(["figures"]);
  });
});

describe("RENDERED: category C2 (step 4) is built, sub-step by sub-step", () => {
  it("only C2 has built sub-steps; the others are still placeholders", () => {
    expect(builtSubSteps("C2")).toEqual(["facts", "applies", "stand", "star", "evidence"]);
    for (const c of ["C1", "C3", "C4", "C5"] as const) expect(isCategoryBuilt(c)).toBe(false);
  });

  it("each C2 sub-step sends only its own keys", () => {
    expect(renderedKeys({ step: 4, sub: "applies" })).toEqual(["applies"]);
    expect(renderedKeys({ step: 4, sub: "stand" })).toEqual(["where_you_stand"]);
    expect(renderedKeys({ step: 4, sub: "star" })).toEqual(["star_situation", "star_task", "star_action", "star_result"]);
    expect(renderedKeys({ step: 4, sub: "evidence" })).toEqual(["evidence_count"]);
    expect(validateRendered({ step: 4, sub: "facts" }, { entered: false }).entered).toBe("unknown_field");
  });

  it("the entry switch is sent from the category itself (sub-step null) as Yes or No only", () => {
    const loc = { step: 4, sub: null };
    expect(renderedKeys(loc)).toEqual(["entered"]);
    expect(validateRendered(loc, { entered: false })).toEqual({});
    expect(validateRendered(loc, { entered: true })).toEqual({});
    expect(validateRendered(loc, { entered: "no" })).toEqual({ entered: "invalid" });
    expect(validateRendered(loc, { figures: {} })).toEqual({ figures: "unknown_field" });
  });

  it("C2 rules apply: of whom women not above the total, None of these exclusive, 1 to 4, word limits, an item", () => {
    const figures = validFigures("C2");
    (figures["C2.2"] as Record<string, number>).now = 999;
    expect(validateRendered({ step: 4, sub: "facts" }, { figures })).toEqual({ "figures.C2.2.now": "lte" });
    expect(validateRendered({ step: 4, sub: "applies" }, { applies: ["none_of_these", "published_promotion_criteria"] })).toEqual({ applies: "exclusive" });
    expect(validateRendered({ step: 4, sub: "stand" }, { where_you_stand: 5 })).toEqual({ where_you_stand: "invalid_option" });
    const long = Array.from({ length: 101 }, () => "w").join(" ");
    expect(validateRendered({ step: 4, sub: "star" }, { star_situation: long, star_task: "t", star_action: "a", star_result: "r" })).toEqual({ star_situation: "word_limit" });
    expect(validateRendered({ step: 4, sub: "evidence" }, { evidence_count: 0 })).toEqual({ evidence_count: "min_items" });
    expect(validateRendered({ step: 4, sub: "evidence" }, { evidence_count: 1 })).toEqual({});
  });

  it("passingSubSteps: the built sub-steps whose saved answers pass", () => {
    expect(passingSubSteps(4, validCategory("C2"))).toEqual(["facts", "applies", "stand", "star", "evidence"]);
    expect(passingSubSteps(4, { ...validCategory("C2"), figures: {}, evidence_count: 0 })).toEqual(["applies", "stand", "star"]);
    expect(passingSubSteps(4, {})).toEqual([]);
    expect(passingSubSteps(3, validCategory("C1"))).toEqual([]); // C1 not built yet
    expect(passingSubSteps(1, {})).toEqual([]); // not a category
  });
});
