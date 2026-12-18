/**
 * Inline error messages (PRD 5.3, decision 50): each validation error code
 * mapped to its message in form-content.json errorMessages. Several codes
 * share a message, and one code can need different messages by field (an
 * empty text box, choice, figure or statement), so the caller says what kind
 * of field it is. {label} is the field's own label, without its code.
 */
import form from "@/content/form-public.json";
import type { ErrorCode } from "@/lib/validation";

export const errorMessages = form.errorMessages;

/** What the message needs to know about the field. */
export type ErrorContext = {
  /** The field's own label, for "{label} cannot be empty." */
  label?: string;
  /**
   * A field type from form-content.json, or what the input stands for:
   * "figure" (a facts-and-figures cell), "stand" (Where you stand),
   * "evidence", "eligibility" (Part A's tick box), "declaration".
   */
  kind?: string;
  min?: number;
  max?: number | string;
  wordLimit?: number;
};

const NUMBER_KINDS = new Set(["number", "currency_gbp", "percentage", "figure"]);
const CHOICE_KINDS = new Set(["single_select", "boolean"]);

const fill = (text: string, values: Record<string, string | number>) =>
  text.replace(/\{(\w+)\}/g, (all, key: string) => (key in values ? String(values[key]) : all));

const yearRange = () => fill(errorMessages.year_range, { currentYear: new Date().getFullYear() });

/** Which errorMessages entry a code shows for a field of this kind. */
function messageFor(code: ErrorCode, ctx: ErrorContext): string | null {
  const kind = ctx.kind ?? "text";
  const m = errorMessages;
  const empty = () => {
    if (kind === "stand") return m.required_stand;
    if (kind === "figure") return m.required_figure;
    if (kind === "evidence") return m.evidence_min;
    if (kind === "multiselect") return m.required_multi;
    if (CHOICE_KINDS.has(kind)) return m.required_choice;
    return fill(m.required_text, { label: ctx.label ?? "" });
  };
  switch (code) {
    case "required":
      return empty();
    case "min_selected":
    case "exclusive":
      return m.required_multi;
    case "invalid_option":
      return kind === "multiselect" ? m.required_multi : kind === "stand" ? m.required_stand : m.required_choice;
    case "invalid":
      if (kind === "tel") return m.phone;
      if (kind === "email") return m.email;
      if (kind === "year") return yearRange();
      if (NUMBER_KINDS.has(kind)) return m.number;
      return empty();
    case "must_be_true":
      return kind === "declaration" ? m.declaration : m.eligibility;
    case "email":
      return m.email;
    case "phone":
      return m.phone;
    case "integer":
      return kind === "year" ? yearRange() : m.number;
    case "min":
      return kind === "year" ? yearRange() : fill(m.min, { min: ctx.min ?? "" });
    case "max":
      return kind === "year" ? yearRange() : fill(m.max, { max: ctx.max ?? "" });
    case "word_limit":
      return fill(m.word_limit, { limit: ctx.wordLimit ?? "" });
    case "lte":
      return m.lte;
    case "min_items":
      return m.evidence_min;
    case "categories_count":
      return m.categories_min;
    case "unknown_field":
      // A key that is not a field: never shown under a field.
      return null;
  }
}

export function errorMessage(code: ErrorCode | undefined, ctx: ErrorContext = {}): string | null {
  return code ? messageFor(code, ctx) : null;
}

/** The context of a field from form-content.json. */
export function fieldContext(field: {
  type: string;
  label?: string;
  min?: number | null;
  max?: number | string | null;
  wordLimit?: number;
}): ErrorContext {
  return { kind: field.type, label: field.label, min: field.min ?? undefined, max: field.max ?? undefined, wordLimit: field.wordLimit };
}
