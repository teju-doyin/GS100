/**
 * The submit response, handed from Review to the confirmation page in the
 * browser's memory only (PRD 4.3): no storage, no URL, no server copy. The
 * application is detached on submit, so a reload or a later visit finds
 * nothing and the page cannot be reopened. The page clears it when it
 * closes, so going back to it finds nothing either.
 */
import type { Confirmation } from "../(form)/actions";

let held: Confirmation | null = null;

export function holdConfirmation(c: Confirmation): void {
  held = c;
}

export function readConfirmation(): Confirmation | null {
  return held;
}

export function clearConfirmation(): void {
  held = null;
}
