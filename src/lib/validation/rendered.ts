/**
 * Validation of what a step actually shows [DECIDED 2026-12-13].
 *
 * Next validates the fields the current step renders, with the shared
 * schemas, in the browser and again on the server. While steps hold
 * placeholder content they render nothing, so Next passes; each step's rules
 * switch on when its real fields are built and listed in RENDERED below.
 *
 * The same check runs on saved answers to decide step statuses, so a step
 * is never "Complete" on rules it does not show yet.
 */
import { stepDef, type Location, type StepKey, type SubKey } from "@/lib/steps";
import {
  type CategoryCode,
  declarationFields,
  type Field,
  partAFields,
  partBFields,
  partDFields,
  partEFields,
} from "./form";
import { categorySubStepSchemas, fieldErrors, sectionSchema } from "./schemas";
import type { ErrorCode } from "./rules";

type SectionKey = "A" | "B" | "D" | "E" | "declarations";

const SECTION_FIELDS: Record<SectionKey, Field[]> = {
  A: partAFields,
  B: partBFields,
  D: partDFields,
  E: partEFields,
  declarations: declarationFields,
};

type SubStepsBuilt = Record<SubKey, boolean>;
const ALL_BUILT: SubStepsBuilt = { facts: true, applies: true, stand: true, star: true, evidence: true };

/**
 * What each step renders. Update this as each step's real content is built.
 *   sections:   field ids shown on Part A, B, D, E and Declarations
 *   categories: per category, the sub-steps built. A category with any
 *               sub-step built also shows "Are you entering this category?"
 *               (PRD 5.2), sent as "entered" from the category's own
 *               location (sub-step null).
 */
export const RENDERED: {
  sections: Record<SectionKey, readonly string[]>;
  categories: Record<CategoryCode, SubStepsBuilt>;
} = {
  sections: {
    // Step 1, Part A: every field (group fields by their child ids).
    A: [
      "a_business_name",
      "a_company_number",
      "a_website",
      "a_year_founded",
      "a_sector",
      "a_employees_fte",
      "a_turnover_last12",
      "a_turnover_prev12",
      "a_description",
      "a_contact_name",
      "a_contact_role",
      "a_contact_email",
      "a_contact_phone",
      "a_nominated_by",
      "a_eligible",
    ],
    // Step 2, Part B: every field (b3_change only while B3 = Yes).
    B: ["b1_risks", "b2_mitigation", "b3_complaint", "b3_change"],
    // Step 8, Part D (optional).
    D: ["d_anything_else"],
    // Step 9, Part E (optional; stored in application_cpp; e3 only while E2 = Yes).
    E: ["e1_join_cpp", "e2_seek_capital", "e3_amount"],
    // Step 10: the five required and two optional declarations.
    declarations: ["decl_1", "decl_2", "decl_3", "decl_4", "decl_5", "decl_case_study", "decl_updates"],
  },
  // Steps 3 to 7, C1 to C5: every sub-step.
  categories: {
    C1: ALL_BUILT,
    C2: ALL_BUILT,
    C3: ALL_BUILT,
    C4: ALL_BUILT,
    C5: ALL_BUILT,
  },
};

/** Input keys each built category sub-step may send (schemas.ts input shape). */
export const SUB_STEP_KEYS: Record<SubKey, readonly string[]> = {
  facts: ["figures"],
  applies: ["applies"],
  stand: ["where_you_stand"],
  star: ["star_situation", "star_task", "star_action", "star_result"],
  evidence: ["evidence_count"],
};

/** The key the entry switch sends, from the category's own location (sub null). */
export const ENTRY_KEY = "entered";

export type Errors = Record<string, ErrorCode>;
type Values = Record<string, unknown>;
type Rendered = typeof RENDERED;

function isSection(key: StepKey): key is SectionKey {
  return key in SECTION_FIELDS;
}

/** Has any sub-step of this category been built? Then its entry switch shows. */
export function isCategoryBuilt(code: CategoryCode, rendered: Rendered = RENDERED): boolean {
  return Object.values(rendered.categories[code]).some(Boolean);
}

/** The built sub-steps of a category, in order. */
export function builtSubSteps(code: CategoryCode, rendered: Rendered = RENDERED): SubKey[] {
  return (Object.keys(rendered.categories[code]) as SubKey[]).filter((k) => rendered.categories[code][k]);
}

/**
 * The sub-steps a category must pass: every built one when entered; only
 * "Where you stand" when not (decision 40: asked in every category).
 */
export function requiredSubSteps(code: CategoryCode, entered: boolean, rendered: Rendered = RENDERED): SubKey[] {
  const built = builtSubSteps(code, rendered);
  return entered ? built : built.filter((k) => k === "stand");
}

/** Whether a category passes, given its passing sub-steps (passingSubSteps). */
export function categoryPasses(code: CategoryCode, entered: boolean, passing: readonly SubKey[], rendered: Rendered = RENDERED): boolean {
  return requiredSubSteps(code, entered, rendered).every((k) => passing.includes(k));
}

/** The field definitions of a section step (Part A, B, D, E, declarations); [] otherwise. */
export function sectionFieldsOf(loc: Location): Field[] {
  const def = stepDef(loc.step);
  return isSection(def.key) ? SECTION_FIELDS[def.key] : [];
}

/** The input keys a location may send, given what it renders. */
export function renderedKeys(loc: Location, rendered: Rendered = RENDERED): readonly string[] {
  const def = stepDef(loc.step);
  if (isSection(def.key)) return rendered.sections[def.key];
  if (!def.category) return [];
  if (loc.sub === null) return isCategoryBuilt(def.category, rendered) ? [ENTRY_KEY] : [];
  return rendered.categories[def.category][loc.sub] ? SUB_STEP_KEYS[loc.sub] : [];
}

/**
 * Errors for the values of one location, checking only what it renders.
 * Any key it does not render is refused ("unknown_field"), so the server
 * never accepts answers for fields the page does not show.
 */
export function validateRendered(loc: Location, values: Values, rendered: Rendered = RENDERED): Errors {
  const def = stepDef(loc.step);
  const keys = renderedKeys(loc, rendered);
  const errors: Errors = {};
  for (const k of Object.keys(values)) if (!keys.includes(k)) errors[k] = "unknown_field";
  if (keys.length === 0) return errors;

  if (isSection(def.key)) {
    const fields = SECTION_FIELDS[def.key].filter((f) => keys.includes(f.id));
    const result = sectionSchema(fields).safeParse(values);
    return result.success ? errors : { ...fieldErrors(result.error), ...errors };
  }
  if (def.category && loc.sub === null) {
    // The entry switch: Yes or No, nothing else (PRD 5.2).
    const v = values[ENTRY_KEY];
    if (v !== undefined && v !== null && typeof v !== "boolean") errors[ENTRY_KEY] = "invalid";
    return errors;
  }
  if (def.category && loc.sub) {
    const result = categorySubStepSchemas[def.category][loc.sub].safeParse(values);
    return result.success ? errors : { ...fieldErrors(result.error), ...errors };
  }
  return errors;
}

/** Picks the rendered keys of a location out of saved data. */
export function pickRendered(loc: Location, saved: Values, rendered: Rendered = RENDERED): Values {
  return Object.fromEntries(renderedKeys(loc, rendered).map((k) => [k, saved[k] ?? null]));
}

/**
 * The built sub-steps of a category step whose saved answers pass their
 * rules (the gold segments). `row` is the saved category row in the input
 * shape, with evidence_count set to the real number of items.
 */
export function passingSubSteps(step: number, row: Values, rendered: Rendered = RENDERED): SubKey[] {
  const code = stepDef(step).category;
  if (!code) return [];
  return builtSubSteps(code, rendered).filter((sub) => {
    const loc = { step, sub };
    return Object.keys(validateRendered(loc, pickRendered(loc, row, rendered), rendered)).length === 0;
  });
}

