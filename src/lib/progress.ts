/**
 * Step statuses and percent complete (PRD 4.2, 5.1) [DECIDED 2026-12-13].
 *
 *   not_entered      a category the applicant chose to skip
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
    if (category && notEntered.includes(n)) out[n] = "not_entered";
    else if (attention.includes(n) && !valid(n)) out[n] = "needs_attention";
    else if (visited.includes(n) && valid(n)) out[n] = "complete";
    else out[n] = "none";
  }
  return out;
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
