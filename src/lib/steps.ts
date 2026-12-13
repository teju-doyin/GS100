/**
 * Application step URLs (PRD 9.5.1: exact paths under /apply are a build choice).
 * Steps 1 to 10 are the form (PRD 6.1 to 6.11); 11 is Review.
 */
export const FIRST_STEP = 1;
export const LAST_FORM_STEP = 10;
export const REVIEW_STEP = 11;

/** Where Start application opens a draft, from applications.last_step. */
export function resumePath(lastStep: number | null | undefined): string {
  const step = Number.isInteger(lastStep) ? (lastStep as number) : FIRST_STEP;
  if (step === REVIEW_STEP) return "/apply/review";
  if (step >= FIRST_STEP && step <= LAST_FORM_STEP) return `/apply/step/${step}`;
  return `/apply/step/${FIRST_STEP}`;
}

/** Parses the [step] route segment: "1" to "10", nothing else. */
export function parseStep(segment: string): number | null {
  if (!/^(?:[1-9]|10)$/.test(segment)) return null;
  return Number(segment);
}
