/**
 * Where a location's answers are stored (PRD 7). Values must already have
 * passed validateRendered, so every key is one the page renders.
 *
 *   Part A, B, D, declarations  → applications (field id = column name)
 *   Part E                      → application_cpp (own table, restricted)
 *   Category sub-steps          → application_categories (one row per category)
 *   Review                      → nothing
 *
 * evidence_count is never written: it is counted from evidence_items.
 */
import { stepDef, type Location } from "@/lib/steps";
import type { CategoryCode } from "@/lib/validation";

type Values = Record<string, unknown>;

export type DraftWrites = {
  applications: Values;
  cpp: Values | null;
  category: { code: CategoryCode; row: Values } | null;
};

export function draftWrites(loc: Location, values: Values): DraftWrites {
  const def = stepDef(loc.step);
  const none: DraftWrites = { applications: {}, cpp: null, category: null };
  const keys = Object.keys(values);

  if (def.key === "review") return none;
  if (def.key === "E") return keys.length ? { ...none, cpp: { ...values } } : none;
  if (def.category) {
    const row = Object.fromEntries(Object.entries(values).filter(([k]) => k !== "evidence_count"));
    return Object.keys(row).length ? { ...none, category: { code: def.category, row } } : none;
  }
  return { ...none, applications: { ...values } };
}
