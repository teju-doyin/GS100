/**
 * Application steps and their URLs (PRD 4, 9.5.1: exact paths under /apply
 * are a build choice).
 *
 *   /apply/step/1 .. /apply/step/10   steps 1 to 10 (form-content.json "steps")
 *   /apply/step/3/facts ...           a category's five sub-steps (PRD 5.1)
 *   /apply/review                     step 11, Review and submit
 *
 * /apply/step/3 (no sub-step) shows a category's first sub-step, or, when
 * the applicant chose not to enter it, its "Where you stand" question only.
 */
import form from "@/content/form-public.json";
import type { CategoryCode } from "@/lib/validation";

export const FIRST_STEP = 1;
export const LAST_FORM_STEP = 10;
export const REVIEW_STEP = 11;
export const TOTAL_STEPS = 11;

export const SUB_KEYS = ["facts", "applies", "stand", "star", "evidence"] as const;
export type SubKey = (typeof SUB_KEYS)[number];

export type StepKey = "A" | "B" | CategoryCode | "D" | "E" | "declarations" | "review";
export type StepGroup = "about" | "categories" | "finish";

export type StepDef = {
  n: number;
  key: StepKey;
  label: string;
  part: string;
  category: CategoryCode | null;
  optional: boolean;
  group: StepGroup;
};

type RawStep = { key: string; label: string; part?: string; category?: boolean; optional?: boolean };

/** The 11 steps, in order, from form-content.json. */
export const STEPS: readonly StepDef[] = (form.steps as RawStep[]).map((s, i) => {
  const key = s.key as StepKey;
  const category = s.category ? (key as CategoryCode) : null;
  const group: StepGroup = key === "A" || key === "B" ? "about" : category ? "categories" : "finish";
  return { n: i + 1, key, label: s.label, part: s.part ?? "", category, optional: Boolean(s.optional), group };
});

if (STEPS.length !== TOTAL_STEPS) throw new Error(`form-content.json has ${STEPS.length} steps, expected ${TOTAL_STEPS}`);

export function stepDef(n: number): StepDef {
  const s = STEPS[n - 1];
  if (!s) throw new Error(`No step ${n}`);
  return s;
}

/** Where the applicant is: a step, and for an entered category its sub-step. */
export type Location = { step: number; sub: SubKey | null };

/** A stable key for a location's answers, e.g. "1/" or "4/star". */
export function locationKey({ step, sub }: Location): string {
  return `${step}/${sub ?? ""}`;
}

export function locationPath({ step, sub }: Location): string {
  if (step === REVIEW_STEP) return "/apply/review";
  return sub ? `/apply/step/${step}/${sub}` : `/apply/step/${step}`;
}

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

export function isSubKey(s: string): s is SubKey {
  return (SUB_KEYS as readonly string[]).includes(s);
}

/** Reads a Location from a pathname, or null if it is not a step page. */
export function parseLocation(pathname: string): Location | null {
  if (pathname === "/apply/review") return { step: REVIEW_STEP, sub: null };
  const m = pathname.match(/^\/apply\/step\/([^/]+)(?:\/([^/]+))?\/?$/);
  if (!m) return null;
  const step = parseStep(m[1]);
  if (step === null) return null;
  const category = stepDef(step).category;
  if (m[2] === undefined) return { step, sub: category ? "facts" : null };
  if (!category || !isSubKey(m[2])) return null;
  return { step, sub: m[2] };
}

/** True unless the step is a category the applicant chose not to enter. */
export type IsEntered = (step: number) => boolean;
const allEntered: IsEntered = () => true;

function arrive(step: number, isEntered: IsEntered): Location {
  return { step, sub: stepDef(step).category && isEntered(step) ? "facts" : null };
}

/**
 * Next: the next sub-step, or the next step. null after Review. A category
 * not entered shows "Where you stand" only (decision 42), so it has no next
 * sub-step.
 */
export function nextLocation(loc: Location, isEntered: IsEntered = allEntered): Location | null {
  if (loc.sub && isEntered(loc.step)) {
    const i = SUB_KEYS.indexOf(loc.sub);
    if (i < SUB_KEYS.length - 1) return { step: loc.step, sub: SUB_KEYS[i + 1] };
  }
  if (loc.step >= TOTAL_STEPS) return null;
  return arrive(loc.step + 1, isEntered);
}

/** Back: the previous sub-step, or the previous step's last part. null on step 1 (back to the landing page). */
export function prevLocation(loc: Location, isEntered: IsEntered = allEntered): Location | null {
  if (loc.sub && isEntered(loc.step)) {
    const i = SUB_KEYS.indexOf(loc.sub);
    if (i > 0) return { step: loc.step, sub: SUB_KEYS[i - 1] };
  }
  if (loc.step <= FIRST_STEP) return null;
  const prev = loc.step - 1;
  const entered = stepDef(prev).category && isEntered(prev);
  return { step: prev, sub: entered ? SUB_KEYS[SUB_KEYS.length - 1] : null };
}
