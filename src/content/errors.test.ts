import { describe, expect, it } from "vitest";
import form from "../../docs/form-content.json";
import { ERROR_CODES } from "@/lib/validation";
import { partAFields } from "@/lib/validation/form";
import { errorMessage, errorMessages, fieldContext } from "./errors";

const m = form.errorMessages;
const field = (id: string) => partAFields.find((f) => f.id === id)!;

describe("error messages (PRD 5.3, decision 50)", () => {
  it("are the errorMessages of form-content.json, word for word", () => {
    const { _rules, ...messages } = m;
    void _rules;
    expect(errorMessages).toEqual(messages);
  });

  it("every error code a field can show has a message from the JSON, with no placeholder left", () => {
    const all = Object.values(m);
    const kinds = ["text", "textarea", "email", "tel", "year", "number", "currency_gbp", "percentage", "figure", "single_select", "multiselect", "stand", "evidence", "eligibility", "declaration"];
    for (const code of ERROR_CODES.filter((c) => c !== "unknown_field")) {
      for (const kind of kinds) {
        const text = errorMessage(code, { kind, min: 0, max: 100, wordLimit: 150 });
        expect(text, `${code} on ${kind}`).toBeTruthy();
        expect(text).not.toMatch(/[{}]|\[TBC/);
        const template = all.find((t) => t.replace(/\{\w+\}/g, "") && new RegExp(`^${t.replace(/[.*+?^$()|[\]\\]/g, "\\$&").replace(/\\?\{\w+\\?\}/g, ".+")}$`).test(text!));
        expect(template, `${code} on ${kind}: "${text}" is not a JSON message`).toBeDefined();
      }
    }
  });

  it("every empty text, number and textarea field: 'This field cannot be empty.', whatever its label (decision 63)", () => {
    expect(m.required_text).toBe("This field cannot be empty.");
    for (const id of ["a_business_name", "a_contact_email", "a_contact_phone", "a_year_founded", "a_employees_fte", "a_turnover_last12", "a_description"]) {
      expect(errorMessage("required", fieldContext(field(id))), id).toBe(m.required_text);
    }
    expect(errorMessage("required", { kind: "textarea" })).toBe(m.required_text);
  });

  it("empty choices, tick-all groups, figures, statements and evidence have their own messages", () => {
    expect(errorMessage("required", fieldContext(field("a_sector")))).toBe(m.required_choice);
    expect(errorMessage("min_selected", { kind: "multiselect" })).toBe(m.required_multi);
    expect(errorMessage("required", { kind: "figure" })).toBe(m.required_figure);
    expect(errorMessage("required", { kind: "stand" })).toBe(m.required_stand);
    expect(errorMessage("min_items", { kind: "evidence" })).toBe(m.evidence_min);
    expect(errorMessage("required", { kind: "evidence" })).toBe(m.evidence_min);
  });

  it("tick boxes: eligibility and declarations", () => {
    expect(errorMessage("must_be_true", { kind: "eligibility" })).toBe(m.eligibility);
    expect(errorMessage("must_be_true", { kind: "declaration" })).toBe(m.declaration);
  });

  it("format and range messages, with {min}, {max}, {limit} and {currentYear} filled in", () => {
    expect(errorMessage("email", fieldContext(field("a_contact_email")))).toBe(m.email);
    expect(errorMessage("phone", fieldContext(field("a_contact_phone")))).toBe(m.phone);
    expect(errorMessage("invalid", { kind: "figure" })).toBe(m.number);
    expect(errorMessage("min", { kind: "number", min: 0 })).toBe("Enter 0 or more.");
    expect(errorMessage("max", { kind: "percentage", max: 100 })).toBe("Enter 100 or less.");
    expect(errorMessage("word_limit", { kind: "textarea", wordLimit: 150 })).toBe("Use 150 words or fewer.");
    expect(errorMessage("lte", { kind: "figure" })).toBe(m.lte);
    expect(errorMessage("categories_count")).toBe(m.categories_min);
    const year = `Enter a year between 1800 and ${new Date().getFullYear()}.`;
    for (const code of ["min", "max", "integer", "invalid"] as const) {
      expect(errorMessage(code, fieldContext(field("a_year_founded")))).toBe(year);
    }
  });

  it("no message when there is no error", () => {
    expect(errorMessage(undefined)).toBeNull();
    expect(errorMessage("unknown_field")).toBeNull();
  });
});
