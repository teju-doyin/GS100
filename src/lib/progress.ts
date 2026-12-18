/**
 * Step statuses and percent complete (PRD 4.2, 5.1) [DECIDED 2026-12-13].
 *
 *   not_entered      a category the applicant chose not to enter, with its
 *                    "Where you stand" answered (decision 40); until then
 *                    it follows the rules below like any other step
 *   needs_attention  Next was pressed on it with errors (attention_steps)
 *                    and it still has errors; never just for opening a step
 *                    from the side panel and leaving it
 *   complete         visited and its answers pass the rules it shows
 *   none             anything else
 *
 * The current step is shown as "current" by the side panel whatever its
 * status. Percent complete = complete or skipped steps among 1 to 10, ÷ 10.
 */
import { LAST_FORM_STEP, STEPS } from "@/lib/steps";

export type StepStatus = "complete" | "needs_attention" | "not_entered" | "none";

export type ProgressInput = {
  visited: readonly number[];
  attention: readonly number[];
  /** Category steps whose application_categories.entered is false. */
  notEntered: readonly number[];
  /** Whether the step's saved answers pass the rules it shows. */
  valid: (step: number) => boolean;
};

export function stepStatuses({ visited, attention, notEntered, valid }: ProgressInput): Record<number, StepStatus> {
  const out: Record<number, StepStatus> = {};
  for (const { n, category } of STEPS) {
    if (category && notEntered.includes(n) && valid(n)) out[n] = "not_entered";
    else if (attention.includes(n) && !valid(n)) out[n] = "needs_attention";
    else if (visited.includes(n) && valid(n)) out[n] = "complete";
    else out[n] = "none";
  }
  return out;
}

/**
 * Review and submit cards (PRD 5.8), one per step 1 to 10:
 *   not_entered      a category the applicant chose not to enter, with its
 *                    "Where you stand" answered (decision 40)
 *   optional_blank   Part D or E with nothing answered
 *   complete         its answers pass every rule
 *   needs_attention  anything else: submitting would fail on it
 * Unlike the side panel, Review shows where every section stands, visited
 * or not: these four are the only states a card has.
 */
export type ReviewStatus = "complete" | "needs_attention" | "not_entered" | "optional_blank";

export function reviewStatuses({
  notEntered,
  valid,
  blank,
}: {
  notEntered: readonly number[];
  valid: (step: number) => boolean;
  /** Whether an optional step has no answer at all. */
  blank: (step: number) => boolean;
}): Record<number, ReviewStatus> {
  const out: Record<number, ReviewStatus> = {};
  for (const { n, category, optional } of STEPS) {
    if (n > LAST_FORM_STEP) continue;
    if (category && notEntered.includes(n)) out[n] = valid(n) ? "not_entered" : "needs_attention";
    else if (optional && blank(n)) out[n] = "optional_blank";
    else out[n] = valid(n) ? "complete" : "needs_attention";
  }
  return out;
}

/** Header counts on Review: categories entered, and sections that would not stop a submit. */
export function reviewCounts(statuses: Record<number, ReviewStatus>, notEntered: readonly number[]) {
  const categories = STEPS.filter((s) => s.category);
  const steps = Object.keys(statuses).map(Number);
  return {
    categoriesEntered: categories.filter((s) => !notEntered.includes(s.n)).length,
    categoriesTotal: categories.length,
    sectionsReady: steps.filter((n) => statuses[n] !== "needs_attention").length,
    sectionsTotal: steps.length,
  };
}

export function percentComplete(statuses: Record<number, StepStatus>): number {
  let done = 0;
  for (let n = 1; n <= LAST_FORM_STEP; n++) {
    if (statuses[n] === "complete" || statuses[n] === "not_entered") done++;
  }
  return Math.round((done / LAST_FORM_STEP) * 100);
}

/**
 * New attention list after Next on a step: added if it had errors, removed
 * if it passed. stillFailing: the page passed but another part of the same
 * step still has errors (a category's other sub-steps), so a step already
 * marked stays marked. It never adds a step: only Next with errors does.
 */
export function attentionAfterNext(
  attention: readonly number[],
  step: number,
  hadErrors: boolean,
  stillFailing = false,
): number[] {
  const rest = attention.filter((s) => s !== step);
  if (hadErrors) return [...rest, step].sort((a, b) => a - b);
  return stillFailing ? [...attention] : rest;
}

export function withVisited(visited: readonly number[], step: number): number[] {
  return visited.includes(step) ? [...visited] : [...visited, step].sort((a, b) => a - b);
}
