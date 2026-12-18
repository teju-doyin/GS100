import { describe, expect, it } from "vitest";
import {
  locationPath,
  nextLocation,
  parseLocation,
  parseStep,
  prevLocation,
  resumePath,
  STEPS,
  type Location,
} from "./steps";

describe("STEPS", () => {
  it("has the 11 steps from form-content.json in order, grouped per PRD 4.2", () => {
    expect(STEPS.map((s) => s.key)).toEqual(["A", "B", "C1", "C2", "C3", "C4", "C5", "D", "E", "declarations", "review"]);
    expect(STEPS.filter((s) => s.group === "about").map((s) => s.n)).toEqual([1, 2]);
    expect(STEPS.filter((s) => s.group === "categories").map((s) => s.n)).toEqual([3, 4, 5, 6, 7]);
    expect(STEPS.filter((s) => s.group === "finish").map((s) => s.n)).toEqual([8, 9, 10, 11]);
    expect(STEPS.filter((s) => s.optional).map((s) => s.key)).toEqual(["D", "E"]);
  });
});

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

describe("parseLocation / locationPath", () => {
  it("reads plain steps, category sub-steps and Review", () => {
    expect(parseLocation("/apply/step/1")).toEqual({ step: 1, sub: null });
    expect(parseLocation("/apply/step/4/star")).toEqual({ step: 4, sub: "star" });
    expect(parseLocation("/apply/review")).toEqual({ step: 11, sub: null });
  });
  it("treats a category without a sub-step as its first sub-step", () => {
    expect(parseLocation("/apply/step/3")).toEqual({ step: 3, sub: "facts" });
  });
  it("refuses unknown paths and sub-steps on non-category steps", () => {
    for (const p of ["/apply", "/apply/start", "/apply/step/11", "/apply/step/1/facts", "/apply/step/3/nope", "/other"]) {
      expect(parseLocation(p)).toBeNull();
    }
  });
  it("round-trips", () => {
    const locs: Location[] = [
      { step: 2, sub: null },
      { step: 5, sub: "evidence" },
      { step: 11, sub: null },
    ];
    for (const l of locs) expect(parseLocation(locationPath(l))).toEqual(l);
  });
});

describe("nextLocation / prevLocation", () => {
  it("walks a category's five sub-steps, then the next step", () => {
    let loc: Location | null = { step: 2, sub: null };
    const seen: string[] = [];
    for (let i = 0; i < 7 && loc; i++) {
      loc = nextLocation(loc);
      if (loc) seen.push(locationPath(loc));
    }
    expect(seen).toEqual([
      "/apply/step/3/facts",
      "/apply/step/3/applies",
      "/apply/step/3/stand",
      "/apply/step/3/star",
      "/apply/step/3/evidence",
      "/apply/step/4/facts",
      "/apply/step/4/applies",
    ]);
  });
  it("skips the sub-steps of a category that is not entered", () => {
    const skipped = (s: number) => s !== 4;
    expect(nextLocation({ step: 3, sub: "evidence" }, skipped)).toEqual({ step: 4, sub: null });
    expect(nextLocation({ step: 4, sub: null }, skipped)).toEqual({ step: 5, sub: "facts" });
    expect(prevLocation({ step: 5, sub: "facts" }, skipped)).toEqual({ step: 4, sub: null });
  });

  it("a category not entered asks Where you stand only: Next and Back leave the step (decision 42)", () => {
    const skipped = (s: number) => s !== 4;
    expect(nextLocation({ step: 4, sub: "stand" }, skipped)).toEqual({ step: 5, sub: "facts" });
    expect(prevLocation({ step: 4, sub: "stand" }, skipped)).toEqual({ step: 3, sub: "evidence" });
    // Entered: the usual sub-steps either side.
    expect(nextLocation({ step: 4, sub: "stand" })).toEqual({ step: 4, sub: "star" });
    expect(prevLocation({ step: 4, sub: "stand" })).toEqual({ step: 4, sub: "applies" });
  });
  it("Back from a category's first sub-step goes to the previous step's last part", () => {
    expect(prevLocation({ step: 4, sub: "facts" })).toEqual({ step: 3, sub: "evidence" });
    expect(prevLocation({ step: 3, sub: "facts" })).toEqual({ step: 2, sub: null });
    expect(prevLocation({ step: 8, sub: null })).toEqual({ step: 7, sub: "evidence" });
  });
  it("Next ends at Review; Back from step 1 leaves the form", () => {
    expect(nextLocation({ step: 10, sub: null })).toEqual({ step: 11, sub: null });
    expect(nextLocation({ step: 11, sub: null })).toBeNull();
    expect(prevLocation({ step: 1, sub: null })).toBeNull();
  });
});
