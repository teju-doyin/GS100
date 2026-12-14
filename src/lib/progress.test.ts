import { describe, expect, it } from "vitest";
import { attentionAfterNext, percentComplete, stepStatuses, withVisited } from "./progress";

const allValid = () => true;

describe("stepStatuses (PRD 5.1)", () => {
  it("nothing visited: no statuses", () => {
    const s = stepStatuses({ visited: [], attention: [], notEntered: [], valid: allValid });
    expect(Object.values(s).every((v) => v === "none")).toBe(true);
  });

  it("complete = visited and valid", () => {
    const s = stepStatuses({ visited: [1, 8], attention: [], notEntered: [], valid: (n) => n !== 8 });
    expect(s[1]).toBe("complete");
    expect(s[8]).toBe("none"); // visited but invalid, and Next was never pressed on it with errors
  });

  it("needs attention only after Next with errors, and only while errors remain", () => {
    const invalid2 = (n: number) => n !== 2;
    expect(stepStatuses({ visited: [], attention: [2], notEntered: [], valid: invalid2 })[2]).toBe("needs_attention");
    expect(stepStatuses({ visited: [2], attention: [2], notEntered: [], valid: allValid })[2]).toBe("complete");
  });

  it("opening a step from the side panel and leaving it never marks it red", () => {
    const s = stepStatuses({ visited: [5], attention: [], notEntered: [], valid: () => false });
    expect(s[5]).toBe("none");
  });

  it("not entered applies to skipped categories only", () => {
    const s = stepStatuses({ visited: [], attention: [4], notEntered: [4, 8], valid: () => false });
    expect(s[4]).toBe("not_entered");
    expect(s[8]).toBe("none"); // not a category
  });
});

describe("percentComplete", () => {
  it("counts complete and skipped steps among 1 to 10, out of 10; Review is not counted", () => {
    const s = stepStatuses({ visited: [1, 2, 11], attention: [], notEntered: [6, 7], valid: allValid });
    expect(percentComplete(s)).toBe(40);
  });
  it("0 and 100", () => {
    expect(percentComplete(stepStatuses({ visited: [], attention: [], notEntered: [], valid: allValid }))).toBe(0);
    const all = Array.from({ length: 10 }, (_, i) => i + 1);
    expect(percentComplete(stepStatuses({ visited: all, attention: [], notEntered: [], valid: allValid }))).toBe(100);
  });
});

describe("attentionAfterNext / withVisited", () => {
  it("adds the step when Next found errors, removes it when Next passed", () => {
    expect(attentionAfterNext([1, 5], 3, true)).toEqual([1, 3, 5]);
    expect(attentionAfterNext([1, 3, 5], 3, false)).toEqual([1, 5]);
    expect(attentionAfterNext([3], 3, true)).toEqual([3]);
  });

  it("keeps a marked step while another part of it still fails, and never adds one that passed", () => {
    expect(attentionAfterNext([1, 3, 5], 3, false, true)).toEqual([1, 3, 5]);
    expect(attentionAfterNext([1, 5], 3, false, true)).toEqual([1, 5]);
    expect(attentionAfterNext([1, 3], 3, false, false)).toEqual([1]);
    expect(attentionAfterNext([1], 3, true, true)).toEqual([1, 3]);
  });
  it("adds a visited step once, sorted", () => {
    expect(withVisited([4, 1], 2)).toEqual([1, 2, 4]);
    expect(withVisited([1, 2], 2)).toEqual([1, 2]);
  });
});
