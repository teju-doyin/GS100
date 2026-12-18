/**
 * Zod schemas for every step, generated from docs/form-content.json.
 * The same schemas run in the browser (on Next) and on the server (on save
 * and on submit). CLAUDE.md: every rule is enforced on both sides.
 *
 * Input shapes match the database columns (PRD 7):
 *   Part A, B, D, declarations: { [field id]: value }       → applications
 *   Category:  { entered, figures, applies, where_you_stand,
 *                star_situation, star_task, star_action, star_result,
 *                evidence_count }                            → application_categories
 *   Part E:    { e1_join_cpp, e2_seek_capital, e3_amount }  → application_cpp
 *
 * Issues carry an ErrorCode as their message and the input key as their path.
 */
import { z } from "zod";
import {
  CATEGORY_CODES,
  type CategoryCode,
  categoryDef,
  categoryLimits,
  declarationFields,
  type Field,
  partAFields,
  partBFields,
  partDFields,
  partEFields,
  subStep,
} from "./form";
import { checkField, type ErrorCode, type Report } from "./rules";

const record = z.record(z.string(), z.unknown());
type Values = Record<string, unknown>;

function reporter(ctx: z.RefinementCtx, base: (string | number)[]): Report {
  return (code: ErrorCode, path: (string | number)[] = []) =>
    ctx.addIssue({ code: "custom", message: code, path: [...base, ...path] });
}

/** A flat step (Part A, B, D, E, declarations): keys are JSON field ids. */
export function sectionSchema(fields: Field[]) {
  const ids = new Set(fields.map((f) => f.id));
  return record.superRefine((values, ctx) => {
    for (const key of Object.keys(values)) {
      if (!ids.has(key)) reporter(ctx, [key])("unknown_field");
    }
    for (const f of fields) checkField(f, values[f.id], values, reporter(ctx, [f.id]));
  });
}

export const partASchema = sectionSchema(partAFields);
export const partBSchema = sectionSchema(partBFields);
export const partDSchema = sectionSchema(partDFields);
export const partESchema = sectionSchema(partEFields);
export const declarationsSchema = sectionSchema(declarationFields);

// ---------------------------------------------------------------------------
// Categories
// ---------------------------------------------------------------------------
const STAR_KEYS = { S: "star_situation", T: "star_task", A: "star_action", R: "star_result" } as const;

/** Facts and figures: figures = { "C2.1": { ago_36m, now }, ... } (PRD 6.3). */
function checkFigures(code: CategoryCode, figures: unknown, report: Report) {
  const rows = subStep(code, "facts").fields;
  if (figures !== undefined && figures !== null && (typeof figures !== "object" || Array.isArray(figures))) {
    return report("invalid", ["figures"]);
  }
  const fig = (figures ?? {}) as Record<string, Record<string, unknown> | undefined>;
  const byId = new Map(rows.map((r) => [r.id, r]));

  for (const key of Object.keys(fig)) {
    if (!rows.some((r) => r.code === key)) report("unknown_field", ["figures", key]);
  }

  for (const row of rows) {
    for (const col of row.columns ?? []) {
      const path = ["figures", row.code!, col];
      const value = fig[row.code!]?.[col];
      // Each cell is checked as its own number field (required, min, max).
      let failed = false;
      checkField({ ...row, columns: undefined }, value, {}, (c) => {
        failed = true;
        report(c, path);
      });
      if (failed || typeof value !== "number") continue;
      // "Of whom" cannot exceed its total in the same column.
      if (row.lte) {
        const total = byId.get(row.lte);
        const totalValue = total ? fig[total.code!]?.[col] : undefined;
        if (typeof totalValue === "number" && value > totalValue) report("lte", path);
      }
    }
  }
}

function checkCategoryPart(code: CategoryCode, key: "applies" | "stand" | "star" | "evidence", values: Values, report: Report) {
  for (const f of subStep(code, key).fields) {
    const inputKey =
      key === "applies" ? "applies" : key === "stand" ? "where_you_stand" : key === "evidence" ? "evidence_count" : STAR_KEYS[f.letter!];
    const value = values[inputKey];
    if (key === "evidence") {
      // PRD 5.6: at least one item. The maximum (3 items, 10 MB) is enforced
      // by the enforce_evidence_limits trigger only; not duplicated here.
      if (typeof value !== "number" || !Number.isInteger(value) || value < 0) report("invalid", [inputKey]);
      else if (value < (f.minItems ?? 1)) report("min_items", [inputKey]);
      continue;
    }
    checkField(f, value, {}, (c, p = []) => report(c, [inputKey, ...p]));
  }
}

/** Schemas for one sub-step, used when the applicant clicks Next on it. */
function subStepSchemas(code: CategoryCode) {
  return {
    facts: record.superRefine((v, ctx) => checkFigures(code, v.figures, reporter(ctx, []))),
    applies: record.superRefine((v, ctx) => checkCategoryPart(code, "applies", v, reporter(ctx, []))),
    stand: record.superRefine((v, ctx) => checkCategoryPart(code, "stand", v, reporter(ctx, []))),
    star: record.superRefine((v, ctx) => checkCategoryPart(code, "star", v, reporter(ctx, []))),
    evidence: record.superRefine((v, ctx) => checkCategoryPart(code, "evidence", v, reporter(ctx, []))),
  };
}

/**
 * A whole category. "Where you stand" is required in every category, entered
 * or not (decision 40); a category not entered (PRD 5.2) is checked on that
 * answer only.
 */
function categorySchema(code: CategoryCode) {
  categoryDef(code); // fail fast if the JSON lost a category
  return record.superRefine((v, ctx) => {
    const report = reporter(ctx, []);
    if (typeof v.entered !== "boolean") return report("invalid", ["entered"]);
    if (!v.entered) return checkCategoryPart(code, "stand", v, report);
    checkFigures(code, v.figures, report);
    checkCategoryPart(code, "applies", v, report);
    checkCategoryPart(code, "stand", v, report);
    checkCategoryPart(code, "star", v, report);
    checkCategoryPart(code, "evidence", v, report);
  });
}

export const categorySchemas = Object.fromEntries(CATEGORY_CODES.map((c) => [c, categorySchema(c)])) as Record<
  CategoryCode,
  ReturnType<typeof categorySchema>
>;

export const categorySubStepSchemas = Object.fromEntries(CATEGORY_CODES.map((c) => [c, subStepSchemas(c)])) as Record<
  CategoryCode,
  ReturnType<typeof subStepSchemas>
>;

// ---------------------------------------------------------------------------
// Whole application (Review and submit, PRD 5.8)
// ---------------------------------------------------------------------------
export const submissionSchema = z
  .object({
    A: partASchema,
    B: partBSchema,
    categories: z.object(categorySchemas),
    D: partDSchema,
    E: partESchema,
    declarations: declarationsSchema,
  })
  .superRefine((app, ctx) => {
    const entered = CATEGORY_CODES.filter((c) => app.categories[c]?.entered === true).length;
    if (entered < categoryLimits.min || entered > categoryLimits.max) {
      ctx.addIssue({ code: "custom", message: "categories_count" satisfies ErrorCode, path: ["categories"] });
    }
  });

/** One schema per step key in form-content.json "steps". */
export const stepSchemas = {
  A: partASchema,
  B: partBSchema,
  ...categorySchemas,
  D: partDSchema,
  E: partESchema,
  declarations: declarationsSchema,
  review: submissionSchema,
};

/** Flatten a failed result to { "a_website": "required", "figures.C2.2.now": "lte", ... }. */
export function fieldErrors(error: z.ZodError): Record<string, ErrorCode> {
  const out: Record<string, ErrorCode> = {};
  for (const issue of error.issues) {
    const key = issue.path.join(".");
    out[key] ??= issue.message as ErrorCode;
  }
  return out;
}
