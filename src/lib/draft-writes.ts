/**
 * Where a location's answers are stored (PRD 7). Values must already have
 * been checked with validateRendered, so every key is one the page renders.
 *
 *   Part A, B, D, declarations  → applications (field id = column name)
 *   Part E                      → application_cpp (own table, restricted)
 *   Category sub-steps          → application_categories (one row per category)
 *   Review                      → nothing
 *
 * evidence_count is never written: it is counted from evidence_items.
 *
 * Drafts may be incomplete, so answers with errors are still saved, except
 * the ones the database cannot hold (text in a number field, an unknown
 * option code, a fractional year...): those are left out of the write and
 * stay on the page, so a save is never refused over them (PRD 5.1).
 * A field that is not shown (showWhen not met, e.g. B3's follow-up while B3
 * is No) is stored as empty.
 */
import { stepDef, type Location } from "@/lib/steps";
import type { CategoryCode, ErrorCode } from "@/lib/validation";
import { isShown } from "@/lib/validation/rules";
import { sectionFieldsOf } from "@/lib/validation/rendered";

type Values = Record<string, unknown>;

export type DraftWrites = {
  applications: Values;
  cpp: Values | null;
  category: { code: CategoryCode; row: Values } | null;
};

/** Error codes for values the database column cannot store. */
const UNSTORABLE: ReadonlySet<ErrorCode> = new Set(["invalid", "invalid_option", "exclusive", "integer", "unknown_field"]);

function storable(loc: Location, values: Values, errors: Partial<Record<string, ErrorCode>>): Values {
  const fields = sectionFieldsOf(loc);
  const out: Values = {};
  for (const [key, value] of Object.entries(values)) {
    const code = errors[key];
    if (code && UNSTORABLE.has(code)) continue;
    const field = fields.find((f) => f.id === key);
    out[key] = field && !isShown(field, values) ? null : value;
  }
  return out;
}

export function draftWrites(loc: Location, input: Values, errors: Partial<Record<string, ErrorCode>> = {}): DraftWrites {
  const def = stepDef(loc.step);
  const none: DraftWrites = { applications: {}, cpp: null, category: null };
  const values = storable(loc, input, errors);
  const keys = Object.keys(values);

  if (def.key === "review") return none;
  if (def.key === "E") return keys.length ? { ...none, cpp: { ...values } } : none;
  if (def.category) {
    const row = Object.fromEntries(Object.entries(values).filter(([k]) => k !== "evidence_count"));
    return Object.keys(row).length ? { ...none, category: { code: def.category, row } } : none;
  }
  return { ...none, applications: { ...values } };
}
