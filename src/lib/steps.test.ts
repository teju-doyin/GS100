import { describe, expect, it } from "vitest";
import { parseStep, resumePath } from "./steps";

describe("resumePath", () => {
  it("opens a new draft at step 1", () => {
    expect(resumePath(1)).toBe("/apply/step/1");
  });
  it("opens the step the applicant left off at", () => {
    expect(resumePath(4)).toBe("/apply/step/4");
    expect(resumePath(10)).toBe("/apply/step/10");
  });
  it("opens Review for 11", () => {
    expect(resumePath(11)).toBe("/apply/review");
  });
  it("falls back to step 1 for anything else", () => {
    for (const v of [null, undefined, 0, 12, -1, 2.5, Number.NaN]) expect(resumePath(v)).toBe("/apply/step/1");
  });
});

describe("parseStep", () => {
  it("accepts 1 to 10", () => {
    for (let i = 1; i <= 10; i++) expect(parseStep(String(i))).toBe(i);
  });
  it("refuses everything else", () => {
    for (const s of ["0", "11", "01", "1.0", "", "abc", "-1", " 1"]) expect(parseStep(s)).toBeNull();
  });
});
