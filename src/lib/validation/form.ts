/**
 * Typed view of docs/form-content.json for the validation builders.
 * The JSON is the source of truth (CLAUDE.md); nothing here adds rules.
 */
import form from "../../../docs/form-content.json";

export type Option = { value: string | number; label: string; exclusive?: boolean };

export type Condition = { field: string; equals: string };

export type Field = {
  id: string;
  type: string;
  code?: string;
  letter?: "S" | "T" | "A" | "R";
  required?: boolean;
  options?: Option[];
  min?: number | null;
  max?: number | "current_year";
  wordLimit?: number;
  minSelected?: number;
  minItems?: number;
  lte?: string;
  columns?: string[];
  fields?: Field[];
  showWhen?: Condition;
  requiredWhen?: Condition;
  requiredUnless?: { field: string; equalsOnly: string[] };
  softWarning?: { outside: [number, number]; message: string };
};

export type SubStep = { key: "facts" | "applies" | "stand" | "star" | "evidence"; fields: Field[] };
export type CategoryDef = { code: CategoryCode; title: string; subSteps: SubStep[] };

export const CATEGORY_CODES = ["C1", "C2", "C3", "C4", "C5"] as const;
export type CategoryCode = (typeof CATEGORY_CODES)[number];

type DeclarationItem = { id: string; required: boolean };

const raw = form as unknown as {
  partA: { fields: Field[] };
  partB: { fields: Field[] };
  partD: { fields: Field[] };
  partE: { fields: Field[] };
  categories: CategoryDef[];
  declarations: { required: { items: DeclarationItem[] }; optional: { items: DeclarationItem[] } };
  config: { minCategoriesEntered: number; maxCategoriesEntered: number };
};

/** Group fields (e.g. turnover, main contact) contribute their child fields. */
export function flatten(fields: Field[]): Field[] {
  return fields.flatMap((f) => (f.type === "group" && f.fields ? f.fields : [f]));
}

export const partAFields = flatten(raw.partA.fields);
export const partBFields = flatten(raw.partB.fields);
export const partDFields = flatten(raw.partD.fields);
export const partEFields = flatten(raw.partE.fields);

/** Declarations have no "type" in the JSON: each is a tick box. */
export const declarationFields: Field[] = [...raw.declarations.required.items, ...raw.declarations.optional.items].map(
  (i) => ({ id: i.id, type: "checkbox", required: i.required }),
);

export const categoryDefs = raw.categories;
export const categoryLimits = {
  min: raw.config.minCategoriesEntered,
  max: raw.config.maxCategoriesEntered,
};

export function categoryDef(code: CategoryCode): CategoryDef {
  const def = raw.categories.find((c) => c.code === code);
  if (!def) throw new Error(`Category ${code} not in form-content.json`);
  return def;
}

export function subStep(code: CategoryCode, key: SubStep["key"]): SubStep {
  const s = categoryDef(code).subSteps.find((x) => x.key === key);
  if (!s) throw new Error(`Sub-step ${key} not in ${code}`);
  return s;
}
