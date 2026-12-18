/**
 * Field-level rules, driven entirely by the field definitions in
 * docs/form-content.json. Shared by every schema in schemas.ts.
 *
 * Errors are reported as stable codes, not wording. The UI maps each code to
 * its message in form-content.json errorMessages (src/content/errors.ts).
 */
import { z } from "zod";
import { countWords } from "@/lib/words";
import type { Field } from "./form";

export const ERROR_CODES = [
  "required", //        empty but required
  "invalid", //         wrong type of value (e.g. text where a number belongs)
  "invalid_option", //  not one of the field's option codes
  "exclusive", //       "None" ticked together with other options (PRD 5.5)
  "min_selected", //    too few ticks
  "word_limit", //      over the word limit (PRD 5.4)
  "email", //           not an email address
  "phone", //           not digits, spaces and a leading + (decision 51)
  "integer", //         a whole number is required (year)
  "min", //             below the minimum
  "max", //             above the maximum
  "lte", //             "of whom" larger than its total, same column (PRD 6.3)
  "must_be_true", //    a required tick box not ticked
  "min_items", //       too few evidence items (PRD 5.6)
  "categories_count", // fewer than 1, or more than 5, categories entered (PRD 5.2)
  "unknown_field", //   a key that is not a field of this step
] as const;
export type ErrorCode = (typeof ERROR_CODES)[number];

export type Report = (code: ErrorCode, path?: (string | number)[]) => void;

export function isEmpty(v: unknown): boolean {
  return v === undefined || v === null || (typeof v === "string" && v.trim() === "") || (Array.isArray(v) && v.length === 0);
}

/** Is a field on screen? Hidden fields (showWhen not met) are not validated. */
export function isShown(field: Field, values: Record<string, unknown>): boolean {
  return !field.showWhen || values[field.showWhen.field] === field.showWhen.equals;
}

/** required, requiredWhen and requiredUnless from the JSON. */
export function isRequired(field: Field, values: Record<string, unknown>): boolean {
  if (field.requiredWhen) return values[field.requiredWhen.field] === field.requiredWhen.equals;
  if (field.requiredUnless) {
    const other = values[field.requiredUnless.field];
    const only = field.requiredUnless.equalsOnly;
    const matches =
      Array.isArray(other) && other.length === only.length && only.every((v) => (other as unknown[]).includes(v));
    if (matches) return false;
  }
  return field.required === true;
}

const emailSchema = z.email();

/**
 * A phone number (decision 51): digits and spaces, with an optional leading
 * +, and at least one digit. Checked on the trimmed value. Keep in step with
 * public.form_check_field (supabase/migrations).
 */
export const PHONE = /^\+?[0-9 ]*[0-9][0-9 ]*$/;

/**
 * Check one field's value. `values` holds the other fields of the same step,
 * keyed by JSON field id, for conditional rules.
 */
export function checkField(field: Field, value: unknown, values: Record<string, unknown>, report: Report): void {
  if (!isShown(field, values)) return;
  const required = isRequired(field, values);

  if (field.type === "checkbox") {
    if (value !== undefined && value !== null && typeof value !== "boolean") return report("invalid");
    if (required && value !== true) report("must_be_true");
    return;
  }

  if (field.type === "multiselect") {
    if (value !== undefined && value !== null && !Array.isArray(value)) return report("invalid");
    const ticked = (value ?? []) as unknown[];
    const options = field.options ?? [];
    if (ticked.some((v) => !options.some((o) => o.value === v))) return report("invalid_option");
    const exclusive = options.filter((o) => o.exclusive).map((o) => o.value);
    if (ticked.length > 1 && ticked.some((v) => exclusive.includes(v as string))) return report("exclusive");
    if (required && ticked.length < (field.minSelected ?? 1)) report("min_selected");
    return;
  }

  if (isEmpty(value)) {
    if (required) report("required");
    return;
  }

  switch (field.type) {
    case "text":
    case "tel":
    case "textarea":
    case "email": {
      if (typeof value !== "string") return report("invalid");
      if (field.type === "email" && !emailSchema.safeParse(value.trim()).success) return report("email");
      if (field.type === "tel" && !PHONE.test(value.trim())) return report("phone");
      if (field.wordLimit !== undefined && countWords(value) > field.wordLimit) report("word_limit");
      return;
    }
    case "year":
    case "number":
    case "currency_gbp":
    case "percentage": {
      if (typeof value !== "number" || !Number.isFinite(value)) return report("invalid");
      if (field.type === "year" && !Number.isInteger(value)) return report("integer");
      if (typeof field.min === "number" && value < field.min) return report("min");
      const max = field.max === "current_year" ? new Date().getFullYear() : field.max;
      if (typeof max === "number" && value > max) return report("max");
      return;
    }
    case "single_select": {
      if (!(field.options ?? []).some((o) => o.value === value)) report("invalid_option");
      return;
    }
    default:
      throw new Error(`No validation rule for field type "${field.type}" (${field.id})`);
  }
}

/** PRD 6.1: outside 5 to 250 employees is a warning, never an error. */
export function softWarning(field: Field, value: unknown): string | null {
  if (!field.softWarning || typeof value !== "number") return null;
  const [lo, hi] = field.softWarning.outside;
  return value < lo || value > hi ? field.softWarning.message : null;
}
