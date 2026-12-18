import { describe, expect, it } from "vitest";
import { numberInputText, numbersOnly, parseNumberInput, phoneOnly } from "./numbers";
import { PHONE } from "./validation/rules";

describe("numbersOnly (facts and figures, decision 38)", () => {
  it("keeps digits and one decimal point", () => {
    expect(numbersOnly("12", false)).toBe("12");
    expect(numbersOnly("22.5", false)).toBe("22.5");
    expect(numbersOnly("1.2.3", false)).toBe("1.23");
    expect(numbersOnly(".5", false)).toBe(".5");
  });

  it("drops letters and other characters, typed or pasted", () => {
    expect(numbersOnly("abc", false)).toBe("");
    expect(numbersOnly("12a", false)).toBe("12");
    expect(numbersOnly("about 20", false)).toBe("20");
    expect(numbersOnly("1,250", false)).toBe("1250");
    expect(numbersOnly("45%", false)).toBe("45");
    expect(numbersOnly("£1 000", false)).toBe("1000");
    expect(numbersOnly("1e5", false)).toBe("15");
  });

  it("drops the minus sign where negative values are not allowed", () => {
    expect(numbersOnly("-3", false)).toBe("3");
    expect(numbersOnly("-", false)).toBe("");
  });

  it("keeps a leading minus sign where negative values are allowed (C3.3)", () => {
    expect(numbersOnly("-4.5", true)).toBe("-4.5");
    expect(numbersOnly("-", true)).toBe("-");
    expect(numbersOnly(" -4", true)).toBe("-4");
    expect(numbersOnly("4-5", true)).toBe("45");
    expect(numbersOnly("--4", true)).toBe("-4");
    expect(numbersOnly("4", true)).toBe("4");
  });
});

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

describe("phoneOnly (phone number, decision 51)", () => {
  it("keeps digits and spaces", () => {
    expect(phoneOnly("01234 567890")).toBe("01234 567890");
    expect(phoneOnly("0123a4")).toBe("01234");
  });

  it("keeps a + only at the start", () => {
    expect(phoneOnly("+44 20 7946 0000")).toBe("+44 20 7946 0000");
    expect(phoneOnly("  +44")).toBe("+44");
    expect(phoneOnly("44+1")).toBe("441");
    expect(phoneOnly("++44")).toBe("+44");
  });

  it("drops brackets, dashes, dots and letters from a pasted number", () => {
    expect(phoneOnly("+44 (0)20-7946.0000 ext")).toBe("+44 02079460000 ");
  });

  it("whatever it keeps passes the server check, once it has a digit", () => {
    for (const typed of ["+44 (0)20-7946", "tel: 0123 456", " + 1", "abc 1"]) {
      expect(PHONE.test(phoneOnly(typed).trim()), typed).toBe(true);
    }
  });
});
