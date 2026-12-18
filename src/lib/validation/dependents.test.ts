import { describe, expect, it } from "vitest";
import { errorKeysToClear } from "./dependents";

const B = { step: 2, sub: null };

describe("errorKeysToClear", () => {
  it("always clears the changed field's own error", () => {
    expect(errorKeysToClear({ step: 1, sub: null }, "a_website")).toEqual(["a_website"]);
  });

  it("requiredUnless: changing B1 clears B2 (required unless only None identified)", () => {
    expect(errorKeysToClear(B, "b1_risks").sort()).toEqual(["b1_risks", "b2_mitigation"]);
  });

  it("showWhen / requiredWhen: changing B3 clears its follow-up", () => {
    expect(errorKeysToClear(B, "b3_complaint").sort()).toEqual(["b3_change", "b3_complaint"]);
  });

  it("a field nothing depends on clears only itself", () => {
    expect(errorKeysToClear(B, "b2_mitigation")).toEqual(["b2_mitigation"]);
    expect(errorKeysToClear(B, "b3_change")).toEqual(["b3_change"]);
  });

  it("lte: changing a total clears its 'of whom' cell in the same column only", () => {
    const facts = { step: 4, sub: "facts" as const }; // C2
    expect(errorKeysToClear(facts, "figures.C2.1.now").sort()).toEqual(["figures.C2.1.now", "figures.C2.2.now"]);
    expect(errorKeysToClear(facts, "figures.C2.3.ago_36m").sort()).toEqual(["figures.C2.3.ago_36m", "figures.C2.4.ago_36m"]);
    expect(errorKeysToClear(facts, "figures.C2.2.now")).toEqual(["figures.C2.2.now"]);
  });

  it("lte is only applied on a facts sub-step", () => {
    expect(errorKeysToClear({ step: 4, sub: "star" }, "figures.C2.1.now")).toEqual(["figures.C2.1.now"]);
  });
});
