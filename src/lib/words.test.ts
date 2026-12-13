import { describe, expect, it } from "vitest";
import { countWords, withinWordLimit } from "./words";

describe("countWords (PRD 5.4)", () => {
  it("counts empty, null and undefined as 0", () => {
    expect(countWords("")).toBe(0);
    expect(countWords(null)).toBe(0);
    expect(countWords(undefined)).toBe(0);
  });

  it("counts whitespace-only text as 0", () => {
    expect(countWords("   \n\t  ")).toBe(0);
  });

  it("splits on any run of spaces, tabs and newlines", () => {
    expect(countWords("  one   two\tthree\n\nfour  ")).toBe(4);
  });

  it("treats punctuation and hyphens as part of a word", () => {
    expect(countWords("22-person firm, all-male board.")).toBe(4);
  });
});

describe("withinWordLimit", () => {
  const words = (n: number) => Array.from({ length: n }, () => "word").join(" ");

  it("allows exactly the limit", () => {
    expect(withinWordLimit(words(50), 50)).toBe(true);
  });

  it("refuses one over the limit", () => {
    expect(withinWordLimit(words(51), 50)).toBe(false);
  });

  it("allows empty text (required-ness is a separate rule)", () => {
    expect(withinWordLimit("", 100)).toBe(true);
  });
});
