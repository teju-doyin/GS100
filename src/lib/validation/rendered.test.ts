import { describe, expect, it } from "vitest";
import {
  builtSubSteps,
  categoryPasses,
  isCategoryBuilt,
  passingSubSteps,
  pickRendered,
  RENDERED,
  renderedKeys,
  requiredSubSteps,
  validateRendered,
} from "./rendered";
import { validCategory, validFigures } from "./test-fixtures";
import form from "../../../docs/form-content.json";

type Rendered = typeof RENDERED;
const withA = (ids: string[]): Rendered => ({ ...RENDERED, sections: { ...RENDERED.sections, A: ids } });

describe("validateRendered: placeholder steps (nothing rendered yet)", () => {
  it("the review step (11), still a placeholder, passes with no values", () => {
    expect(validateRendered({ step: 11, sub: null }, {})).toEqual({});
  });
  it("refuses any value for a field the page does not render", () => {
    expect(validateRendered({ step: 11, sub: null }, { d_anything_else: "X" })).toEqual({ d_anything_else: "unknown_field" });
    expect(validateRendered({ step: 1, sub: null }, { b1_risks: [] }).b1_risks).toBe("unknown_field");
    expect(validateRendered({ step: 8, sub: null }, { e1_join_cpp: "yes" })).toEqual({ e1_join_cpp: "unknown_field" });
    expect(validateRendered({ step: 5, sub: "star" }, { applies: [] }).applies).toBe("unknown_field");
  });
});

describe("RENDERED: steps 8, 9 and 10 are built", () => {
  it("lists every Part D, Part E and declaration field id from form-content.json, in order", () => {
    expect(RENDERED.sections.D).toEqual(form.partD.fields.map((f) => f.id));
    expect(RENDERED.sections.E).toEqual(form.partE.fields.map((f) => f.id));
    expect(RENDERED.sections.declarations).toEqual(
      [...form.declarations.required.items, ...form.declarations.optional.items].map((i) => i.id),
    );
  });

  it("Part D and Part E are optional: empty passes; Part D over 100 words does not", () => {
    expect(validateRendered({ step: 8, sub: null }, {})).toEqual({});
    expect(validateRendered({ step: 9, sub: null }, {})).toEqual({});
    const long = Array.from({ length: 101 }, () => "w").join(" ");
    expect(validateRendered({ step: 8, sub: null }, { d_anything_else: long })).toEqual({ d_anything_else: "word_limit" });
  });

  it("Part E: option codes only; E3 checked only while E2 = Yes", () => {
    const loc = { step: 9, sub: null };
    expect(validateRendered(loc, { e1_join_cpp: "maybe" })).toEqual({ e1_join_cpp: "invalid_option" });
    expect(validateRendered(loc, { e2_seek_capital: "yes", e3_amount: "over_2m" })).toEqual({});
    expect(validateRendered(loc, { e2_seek_capital: "yes", e3_amount: "lots" })).toEqual({ e3_amount: "invalid_option" });
  });

  it("declarations: the five required must be ticked; the two optional need not be", () => {
    const loc = { step: 10, sub: null };
    expect(validateRendered(loc, {})).toEqual({
      decl_1: "must_be_true",
      decl_2: "must_be_true",
      decl_3: "must_be_true",
      decl_4: "must_be_true",
      decl_5: "must_be_true",
    });
    const five = { decl_1: true, decl_2: true, decl_3: true, decl_4: true, decl_5: true };
    expect(validateRendered(loc, five)).toEqual({});
    expect(validateRendered(loc, { ...five, decl_case_study: false, decl_updates: true })).toEqual({});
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
  it("every category C1 to C5 has all five sub-steps built", () => {
    for (const c of ["C1", "C2", "C3", "C4", "C5"] as const) {
      expect(isCategoryBuilt(c)).toBe(true);
      expect(builtSubSteps(c)).toEqual(["facts", "applies", "stand", "star", "evidence"]);
    }
  });

  it("C3.3 gender pay gap may be negative and blank; C5.3 may be blank (PRD 6.3)", () => {
    const c3 = validFigures("C3");
    (c3["C3.3"] as Record<string, unknown>).now = -12.5;
    (c3["C3.3"] as Record<string, unknown>).ago_36m = null;
    expect(validateRendered({ step: 5, sub: "facts" }, { figures: c3 })).toEqual({});
    (c3["C3.3"] as Record<string, unknown>).now = 101;
    expect(validateRendered({ step: 5, sub: "facts" }, { figures: c3 })).toEqual({ "figures.C3.3.now": "max" });
    const c5 = validFigures("C5");
    delete c5["C5.3"];
    expect(validateRendered({ step: 7, sub: "facts" }, { figures: c5 })).toEqual({});
    const c1 = validFigures("C1");
    (c1["C1.1"] as Record<string, unknown>).now = -1;
    expect(validateRendered({ step: 3, sub: "facts" }, { figures: c1 })).toEqual({ "figures.C1.1.now": "min" });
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

  it("requiredSubSteps and categoryPasses: entered, every sub-step; not entered, Where you stand only (decision 40)", () => {
    expect(requiredSubSteps("C2", true)).toEqual(["facts", "applies", "stand", "star", "evidence"]);
    expect(requiredSubSteps("C2", false)).toEqual(["stand"]);
    expect(categoryPasses("C2", false, ["stand"])).toBe(true);
    expect(categoryPasses("C2", false, [])).toBe(false);
    expect(categoryPasses("C2", false, ["facts", "applies", "star", "evidence"])).toBe(false);
    expect(categoryPasses("C2", true, ["stand"])).toBe(false);
    expect(categoryPasses("C2", true, ["facts", "applies", "stand", "star", "evidence"])).toBe(true);
  });

  it("passingSubSteps: the built sub-steps whose saved answers pass", () => {
    expect(passingSubSteps(4, validCategory("C2"))).toEqual(["facts", "applies", "stand", "star", "evidence"]);
    expect(passingSubSteps(4, { ...validCategory("C2"), figures: {}, evidence_count: 0 })).toEqual(["applies", "stand", "star"]);
    expect(passingSubSteps(4, {})).toEqual([]);
    expect(passingSubSteps(3, validCategory("C1"))).toEqual(["facts", "applies", "stand", "star", "evidence"]);
    expect(passingSubSteps(1, {})).toEqual([]); // not a category
  });
});
