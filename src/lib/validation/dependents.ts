/**
 * Which errors to clear when an answer changes [DECIDED 2026-12-13].
 *
 * A change clears its own error at once, and the errors of fields whose
 * rules depend on it, because those may no longer apply. New errors still
 * appear only after Next (PRD 5.3): this never adds one.
 *
 * Dependencies, all from docs/form-content.json:
 *   showWhen, requiredWhen, requiredUnless  → field ids on the same step
 *   lte (facts and figures)                 → the "of whom" cell in the same
 *                                             column as the changed total
 *
 * Error keys are the paths schemas.ts reports: "b2_mitigation",
 * "figures.C2.2.now" (figures by row code, then column).
 */
import { stepDef, type Location } from "@/lib/steps";
import { subStep } from "./form";
import { sectionFieldsOf } from "./rendered";

const FIGURE = /^figures\.(.+)\.([^.]+)$/;

export function errorKeysToClear(loc: Location, changed: string): string[] {
  const out = new Set([changed]);

  for (const f of sectionFieldsOf(loc)) {
    const on = [f.showWhen?.field, f.requiredWhen?.field, f.requiredUnless?.field];
    if (on.includes(changed)) out.add(f.id);
  }

  const def = stepDef(loc.step);
  const cell = FIGURE.exec(changed);
  if (def.category && loc.sub === "facts" && cell) {
    const [, code, column] = cell;
    const rows = subStep(def.category, "facts").fields;
    const total = rows.find((r) => r.code === code);
    for (const r of rows) if (total && r.lte === total.id) out.add(`figures.${r.code}.${column}`);
  }

  return [...out];
}
