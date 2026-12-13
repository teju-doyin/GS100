import "server-only";
import { createUserClient } from "@/lib/supabase/server";
import { percentComplete, stepStatuses, type StepStatus } from "@/lib/progress";
import { locationKey, STEPS, SUB_KEYS, type Location } from "@/lib/steps";
import { pickRendered, RENDERED, renderedKeys, validateRendered } from "@/lib/validation/rendered";

export type ShellData = {
  statuses: Record<number, StepStatus>;
  percent: number;
  visited: number[];
  notEntered: number[];
  saveLaterEnabled: boolean;
  /**
   * Saved answers of the built steps, by locationKey, so a resumed draft
   * shows them. Only the fields each step renders; the applicant's own
   * draft only (row-level security).
   */
  saved: Record<string, Row>;
};

type Row = Record<string, unknown>;

/**
 * Everything the shell needs, read as the applicant (row-level security
 * limits every query to their own draft). null when there is no draft:
 * the layout then sends the visitor back to the landing page.
 */
export async function loadShell(): Promise<ShellData | null> {
  const db = await createUserClient();

  const [{ data: app }, { data: settings }] = await Promise.all([
    db.from("applications").select("*").eq("status", "draft").maybeSingle(),
    db.from("programme_settings").select("save_later_enabled").single(),
  ]);
  if (!app) return null;

  const [{ data: categories }, { data: cpp }, { data: usage }] = await Promise.all([
    db.from("application_categories").select("*").eq("application_id", app.id),
    db.from("application_cpp").select("*").eq("application_id", app.id).maybeSingle(),
    db.from("evidence_usage").select("category, item_count").eq("application_id", app.id),
  ]);

  const categoryRow = (code: string): Row | undefined => categories?.find((c) => c.category === code);
  const evidenceCount = (code: string) => usage?.find((u) => u.category === code)?.item_count ?? 0;

  const notEntered = STEPS.filter((s) => s.category && categoryRow(s.category)?.entered === false).map((s) => s.n);

  const passes = (loc: Location, saved: Row) => Object.keys(validateRendered(loc, pickRendered(loc, saved))).length === 0;

  const valid = (n: number): boolean => {
    const def = STEPS[n - 1];
    if (def.key === "review") return true;
    if (def.key === "E") return passes({ step: n, sub: null }, (cpp ?? {}) as Row);
    if (def.category) {
      const row = { ...(categoryRow(def.category) ?? {}), evidence_count: evidenceCount(def.category) };
      return SUB_KEYS.filter((k) => RENDERED.categories[k]).every((sub) => passes({ step: n, sub }, row));
    }
    return passes({ step: n, sub: null }, app as Row);
  };

  const statuses = stepStatuses({
    visited: app.visited_steps,
    attention: app.attention_steps,
    notEntered,
    valid,
  });

  // Section steps (Part A, B, D, declarations from applications; Part E from
  // application_cpp). Category sub-steps join this when they are built.
  const saved: Record<string, Row> = {};
  for (const def of STEPS) {
    if (def.category || def.key === "review") continue;
    const loc = { step: def.n, sub: null };
    if (renderedKeys(loc).length === 0) continue;
    saved[locationKey(loc)] = pickRendered(loc, (def.key === "E" ? (cpp ?? {}) : app) as Row);
  }

  return {
    saved,
    statuses,
    percent: percentComplete(statuses),
    visited: app.visited_steps,
    notEntered,
    // Always read, never hard-coded (CLAUDE.md). If it cannot be read, the
    // button is hidden rather than promising a save that may not exist.
    saveLaterEnabled: settings?.save_later_enabled === true,
  };
}
