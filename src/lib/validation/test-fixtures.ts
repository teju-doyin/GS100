/**
 * Test helpers only: a complete, valid application built from
 * form-content.json, so tests change one value at a time.
 */
import { CATEGORY_CODES, type CategoryCode, type Field, declarationFields, partAFields, partBFields, partDFields, subStep } from "./form";

function validValue(f: Field): unknown {
  switch (f.type) {
    case "text":
      return "Sample";
    case "tel":
      return "01234 567890";
    case "email":
      return "person@example.org";
    case "textarea":
      return "A short answer.";
    case "year":
      return 2015;
    case "number":
    case "currency_gbp":
      return 10;
    case "percentage":
      return 50;
    case "single_select":
      return f.options![0].value;
    case "multiselect":
      return [f.options!.find((o) => !o.exclusive)!.value];
    case "checkbox":
      return true;
    default:
      throw new Error(`No fixture for ${f.type}`);
  }
}

const section = (fields: Field[]) => Object.fromEntries(fields.map((f) => [f.id, validValue(f)]));

export const validPartA = () => section(partAFields);
export const validPartB = () => ({ ...section(partBFields), b3_complaint: "no", b3_change: "" });
export const validPartD = () => section(partDFields);
export const validPartE = () => ({}); // all optional
export const validDeclarations = () => section(declarationFields);

export function validFigures(code: CategoryCode) {
  const rows = subStep(code, "facts").fields;
  return Object.fromEntries(
    rows.map((r) => {
      // Totals 10, "of whom" 5, percentages 50.
      const v = r.type === "percentage" ? 50 : r.lte ? 5 : 10;
      return [r.code!, { ago_36m: v, now: v }];
    }),
  );
}

export function validCategory(code: CategoryCode) {
  const applies = subStep(code, "applies").fields[0];
  return {
    entered: true,
    figures: validFigures(code),
    applies: [applies.options!.find((o) => !o.exclusive)!.value],
    where_you_stand: 3,
    star_situation: "Situation words.",
    star_task: "Task words.",
    star_action: "Action words.",
    star_result: "Result words.",
    evidence_count: 1,
  };
}

/** A category not entered: Where you stand is still answered (decision 40). */
export const notEntered = (stand = 2) => ({ entered: false, where_you_stand: stand });

export function validApplication() {
  return {
    A: validPartA(),
    B: validPartB(),
    categories: Object.fromEntries(CATEGORY_CODES.map((c) => [c, validCategory(c)])) as unknown as Record<
      CategoryCode,
      Record<string, unknown>
    >,
    D: validPartD(),
    E: validPartE(),
    declarations: validDeclarations(),
  };
}

/** n words of text. */
export const words = (n: number) => Array.from({ length: n }, () => "word").join(" ");
