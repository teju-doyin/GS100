import { describe, expect, it } from "vitest";
import { fileSize, fits, gaugeLevel, isLink, mb, wholeMb } from "./evidence";

const MB = 1024 * 1024;

describe("evidence sizes (PRD 5.6)", () => {
  it("megabytes to one decimal place", () => {
    expect(mb(0)).toBe("0");
    expect(mb(0.5 * MB)).toBe("0.5");
    expect(mb(9.5 * MB)).toBe("9.5");
    expect(mb(10 * MB)).toBe("10");
    expect(wholeMb(10485760)).toBe(10);
  });

  it("file details: KB under 1 MB, then MB", () => {
    expect(fileSize(184 * 1024)).toBe("184 KB");
    expect(fileSize(200)).toBe("1 KB");
    expect(fileSize(1.2 * MB)).toBe("1.2 MB");
  });
});

describe("gauge colour", () => {
  it("blue below 80%, gold from 80%, red at 100%", () => {
    expect(gaugeLevel(0, 10 * MB, 0.8)).toBe("ok");
    expect(gaugeLevel(7.9 * MB, 10 * MB, 0.8)).toBe("ok");
    expect(gaugeLevel(8 * MB, 10 * MB, 0.8)).toBe("warn");
    expect(gaugeLevel(10 * MB, 10 * MB, 0.8)).toBe("full");
  });
});

describe("limits and links", () => {
  it("a file fits only if the category stays within its total", () => {
    expect(fits(9 * MB, MB, 10 * MB)).toBe(true);
    expect(fits(9 * MB, MB + 1, 10 * MB)).toBe(false);
  });

  it("links must start with http:// or https://", () => {
    expect(isLink("https://example.org/a")).toBe(true);
    expect(isLink("http://example.org")).toBe(true);
    expect(isLink("example.org")).toBe(false);
    expect(isLink("ftp://example.org")).toBe(false);
    expect(isLink("https://")).toBe(false);
  });
});
