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
import { declarationFields, type Field, partAFields, partBFields, partDFields, partEFields } from "./form";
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

/**
 * What each step renders. Update this as each step's real content is built.
 *   sections:   field ids shown on Part A, B, D, E and Declarations
 *   categories: sub-steps built (the same for every category)
 */
export const RENDERED: { sections: Record<SectionKey, readonly string[]>; categories: Record<SubKey, boolean> } = {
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
    D: [],
    E: [],
    declarations: [],
  },
  categories: { facts: false, applies: false, stand: false, star: false, evidence: false },
};

/** Input keys each built category sub-step may send (schemas.ts input shape). */
export const SUB_STEP_KEYS: Record<SubKey, readonly string[]> = {
  facts: ["figures"],
  applies: ["applies"],
  stand: ["where_you_stand"],
  star: ["star_situation", "star_task", "star_action", "star_result"],
  evidence: ["evidence_count"],
};

export type Errors = Record<string, ErrorCode>;
type Values = Record<string, unknown>;

function isSection(key: StepKey): key is SectionKey {
  return key in SECTION_FIELDS;
}

/** The field definitions of a section step (Part A, B, D, E, declarations); [] otherwise. */
export function sectionFieldsOf(loc: Location): Field[] {
  const def = stepDef(loc.step);
  return isSection(def.key) ? SECTION_FIELDS[def.key] : [];
}

/** The input keys a location may send, given what it renders. */
export function renderedKeys(loc: Location, rendered = RENDERED): readonly string[] {
  const def = stepDef(loc.step);
  if (isSection(def.key)) return rendered.sections[def.key];
  if (def.category && loc.sub && rendered.categories[loc.sub]) return SUB_STEP_KEYS[loc.sub];
  return [];
}

/**
 * Errors for the values of one location, checking only what it renders.
 * Any key it does not render is refused ("unknown_field"), so the server
 * never accepts answers for fields the page does not show.
 */
export function validateRendered(loc: Location, values: Values, rendered = RENDERED): Errors {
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
  if (def.category && loc.sub) {
    const result = categorySubStepSchemas[def.category][loc.sub].safeParse(values);
    return result.success ? errors : { ...fieldErrors(result.error), ...errors };
  }
  return errors;
}

/** Picks the rendered keys of a location out of saved data. */
export function pickRendered(loc: Location, saved: Values, rendered = RENDERED): Values {
  return Object.fromEntries(renderedKeys(loc, rendered).map((k) => [k, saved[k] ?? null]));
}
