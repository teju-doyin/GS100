import "server-only";
import { createUserClient } from "@/lib/supabase/server";
import { percentComplete, reviewStatuses, stepStatuses, type ReviewStatus, type StepStatus } from "@/lib/progress";
import { isEmpty } from "@/lib/validation/rules";
import { locationKey, STEPS, SUB_KEYS, type Location, type SubKey } from "@/lib/steps";
import { categoryPasses, passingSubSteps, pickRendered, renderedKeys, validateRendered } from "@/lib/validation/rendered";
import type { CategoryCode } from "@/lib/validation";

/** One evidence item as the applicant sees it (PRD 5.6). */
export type EvidenceItem = {
  id: string;
  kind: "file" | "link";
  fileName: string | null;
  sizeBytes: number;
  url: string | null;
};

export type ShellData = {
  /** The applicant's own draft; the evidence actions need it. */
  applicationId: string;
  statuses: Record<number, StepStatus>;
  /** Review and submit cards, steps 1 to 10 (PRD 5.8). */
  review: Record<number, ReviewStatus>;
  percent: number;
  visited: number[];
  notEntered: number[];
  /**
   * Category steps the applicant has never opened or answered (no saved
   * row). They count as entered (PRD 5.2: default Yes), so Review asks the
   * applicant to choose.
   */
  untouched: number[];
  /** Per category step, the built sub-steps whose saved answers pass their rules (gold segments). */
  subDone: Record<number, SubKey[]>;
  saveLaterEnabled: boolean;
  /**
   * Saved answers of the built steps, by locationKey, so a resumed draft
   * shows them. Only the fields each step renders; the applicant's own
   * draft only (row-level security).
   */
  saved: Record<string, Row>;
  /** Evidence items by category, oldest first. */
  evidence: Partial<Record<CategoryCode, EvidenceItem[]>>;
  /** Evidence limits from programme_settings (the database enforces them). */
  evidenceLimits: { maxItems: number; maxTotalBytes: number };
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
    db
      .from("programme_settings")
      .select("save_later_enabled, evidence_max_items, evidence_max_total_bytes")
      .single(),
  ]);
  if (!app) return null;

  const [{ data: categories }, { data: cpp }, { data: items }] = await Promise.all([
    db.from("application_categories").select("*").eq("application_id", app.id),
    db.from("application_cpp").select("*").eq("application_id", app.id).maybeSingle(),
    db
      .from("evidence_items")
      .select("id, category, kind, file_name, size_bytes, url, created_at")
      .eq("application_id", app.id)
      .order("created_at"),
  ]);

  const categoryRow = (code: string): Row | undefined => categories?.find((c) => c.category === code);
  const evidence: ShellData["evidence"] = {};
  for (const i of items ?? []) {
    (evidence[i.category as CategoryCode] ??= []).push({
      id: i.id,
      kind: i.kind as EvidenceItem["kind"],
      fileName: i.file_name,
      sizeBytes: Number(i.size_bytes),
      url: i.url,
    });
  }
  /** A category's saved answers in the input shape (schemas.ts), with its evidence count. */
  const categoryValues = (code: CategoryCode): Row => ({
    ...(categoryRow(code) ?? {}),
    evidence_count: evidence[code]?.length ?? 0,
  });

  const notEntered = STEPS.filter((s) => s.category && categoryRow(s.category)?.entered === false).map((s) => s.n);

  const passes = (loc: Location, saved: Row) => Object.keys(validateRendered(loc, pickRendered(loc, saved))).length === 0;

  const subDone: Record<number, SubKey[]> = {};
  for (const def of STEPS) {
    if (def.category) subDone[def.n] = passingSubSteps(def.n, categoryValues(def.category));
  }

  const valid = (n: number): boolean => {
    const def = STEPS[n - 1];
    if (def.key === "review") return true;
    if (def.key === "E") return passes({ step: n, sub: null }, (cpp ?? {}) as Row);
    // Not entered: Where you stand only (decision 40).
    if (def.category) return categoryPasses(def.category, !notEntered.includes(n), subDone[n]);
    return passes({ step: n, sub: null }, app as Row);
  };

  const statuses = stepStatuses({
    visited: app.visited_steps,
    attention: app.attention_steps,
    notEntered,
    valid,
  });

  /** An optional section step (Part D, E) with no answer at all. */
  const blank = (n: number): boolean => {
    const loc = { step: n, sub: null };
    const source = (STEPS[n - 1].key === "E" ? (cpp ?? {}) : app) as Row;
    return Object.values(pickRendered(loc, source)).every(isEmpty);
  };
  const review = reviewStatuses({ notEntered, valid, blank });

  // Saved answers of every built location: section steps from applications
  // (Part E from application_cpp); category sub-steps and the entry switch
  // from application_categories.
  const saved: Record<string, Row> = {};
  for (const def of STEPS) {
    if (def.key === "review") continue;
    const locs: Location[] = def.category
      ? [{ step: def.n, sub: null }, ...SUB_KEYS.map((sub) => ({ step: def.n, sub }))]
      : [{ step: def.n, sub: null }];
    for (const loc of locs) {
      if (renderedKeys(loc).length === 0) continue;
      const source = def.category ? categoryValues(def.category) : def.key === "E" ? (cpp ?? {}) : app;
      saved[locationKey(loc)] = pickRendered(loc, source as Row);
    }
  }

  return {
    applicationId: app.id,
    saved,
    statuses,
    review,
    percent: percentComplete(statuses),
    visited: app.visited_steps,
    notEntered,
    untouched: STEPS.filter((s) => s.category && !categoryRow(s.category)).map((s) => s.n),
    subDone,
    // Always read, never hard-coded (CLAUDE.md). If it cannot be read, the
    // button is hidden rather than promising a save that may not exist.
    saveLaterEnabled: settings?.save_later_enabled === true,
    evidence,
    evidenceLimits: {
      maxItems: settings?.evidence_max_items ?? 0,
      maxTotalBytes: Number(settings?.evidence_max_total_bytes ?? 0),
    },
  };
}
