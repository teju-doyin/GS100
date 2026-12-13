import { describe, expect, it } from "vitest";
import { pickRendered, RENDERED, renderedKeys, validateRendered } from "./rendered";
import { validFigures } from "./test-fixtures";

type Rendered = typeof RENDERED;
const withA = (ids: string[]): Rendered => ({ ...RENDERED, sections: { ...RENDERED.sections, A: ids } });
const withFacts: Rendered = { ...RENDERED, categories: { ...RENDERED.categories, facts: true } };

describe("validateRendered: placeholder steps (nothing rendered yet)", () => {
  it("every step passes with no values", () => {
    for (let step = 1; step <= 11; step++) expect(validateRendered({ step, sub: step >= 3 && step <= 7 ? "facts" : null }, {})).toEqual({});
  });
  it("refuses any value for a field the page does not render", () => {
    expect(validateRendered({ step: 1, sub: null }, { a_business_name: "X" })).toEqual({ a_business_name: "unknown_field" });
    expect(validateRendered({ step: 4, sub: "star" }, { star_task: "x" })).toEqual({ star_task: "unknown_field" });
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
