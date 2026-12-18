import { describe, expect, it } from "vitest";
import form from "../../docs/form-content.json";
import { config, formatDate, isTbc, parseConfig } from "./config";

const valid = () => structuredClone(form) as { config: Record<string, unknown> };

describe("config from form-content.json (PRD 9.4)", () => {
  it("loads the real file", () => {
    expect(config.programmeName).toBe(form.config.programmeName);
    expect(config.evidence.maxItems).toBe(form.config.evidence.maxItems);
  });

  it("collects word limits from every field that has one (PRD 5.4)", () => {
    expect(config.wordLimits.a_description).toBe(50);
    expect(config.wordLimits.b2_mitigation).toBe(100);
    expect(config.wordLimits.d_anything_else).toBe(100);
    expect(config.wordLimits.c5_star_r).toBe(100);
    expect(Object.keys(config.wordLimits)).toHaveLength(24);
  });

  it("accepts a closing date that is not set", () => {
    const f = valid();
    f.config.closingDate = null;
    expect(parseConfig(f).closingDate).toBeNull();
  });

  it("refuses a closing date in the wrong format", () => {
    const f = valid();
    f.config.closingDate = "1 February 2027";
    expect(() => parseConfig(f)).toThrow(/closingDate/);
  });

  it("accepts [TBC] or a real email as the contact email", () => {
    const f = valid();
    f.config.contactEmail = "[TBC]";
    expect(parseConfig(f).contactEmail).toBe("[TBC]");
    f.config.contactEmail = "help@example.org";
    expect(parseConfig(f).contactEmail).toBe("help@example.org");
  });

  it("refuses an invented-looking contact email that is not an email", () => {
    const f = valid();
    f.config.contactEmail = "contact us";
    expect(() => parseConfig(f)).toThrow(/contactEmail/);
  });

  it("refuses a missing evidence limit", () => {
    const f = valid();
    f.config.evidence = { ...(f.config.evidence as object), maxItems: undefined };
    expect(() => parseConfig(f)).toThrow(/maxItems/);
  });

  it("cannot be changed at runtime", () => {
    expect(Object.isFrozen(config)).toBe(true);
  });
});

describe("formatDate (PRD 9.5.7)", () => {
  it("writes dates as '8 March 2027'", () => {
    expect(formatDate("2027-03-08")).toBe("8 March 2027");
    expect(formatDate("2027-02-01")).toBe("1 February 2027");
  });

  it("refuses anything that is not YYYY-MM-DD", () => {
    expect(() => formatDate("08/03/2027")).toThrow();
  });
});

describe("isTbc", () => {
  it("recognises [TBC] and [TBC: …]", () => {
    expect(isTbc("[TBC]")).toBe(true);
    expect(isTbc("[TBC: wording]")).toBe(true);
    expect(isTbc("help@example.org")).toBe(false);
    expect(isTbc(null)).toBe(false);
  });
});
