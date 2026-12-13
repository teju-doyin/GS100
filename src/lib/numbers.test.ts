import { describe, expect, it } from "vitest";
import { numberInputText, parseNumberInput } from "./numbers";

describe("parseNumberInput", () => {
  it("empty is null", () => {
    expect(parseNumberInput("")).toBeNull();
    expect(parseNumberInput("   ")).toBeNull();
  });

  it("whole numbers and decimals become numbers", () => {
    expect(parseNumberInput("2015")).toBe(2015);
    expect(parseNumberInput(" 22 ")).toBe(22);
    expect(parseNumberInput("22.5")).toBe(22.5);
    expect(parseNumberInput("0")).toBe(0);
    expect(parseNumberInput("-3")).toBe(-3); // the schema then reports "min"
  });

  it("thousands separators are allowed", () => {
    expect(parseNumberInput("1,250,000")).toBe(1250000);
    expect(parseNumberInput("1 250 000")).toBe(1250000);
    expect(parseNumberInput("12,500.50")).toBe(12500.5);
  });

  it("anything else stays as typed, so the schema reports it as invalid", () => {
    expect(parseNumberInput("about 20")).toBe("about 20");
    expect(parseNumberInput("1,25")).toBe("1,25");
    expect(parseNumberInput("£100")).toBe("£100");
    expect(parseNumberInput("1e5")).toBe("1e5");
  });
});

describe("numberInputText", () => {
  it("shows numbers and typed text; nothing for empty", () => {
    expect(numberInputText(1250000)).toBe("1250000");
    expect(numberInputText("about 20")).toBe("about 20");
    expect(numberInputText(null)).toBe("");
    expect(numberInputText(undefined)).toBe("");
  });
});
