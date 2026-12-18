/**
 * Word counting (PRD 5.4): whitespace-separated words.
 * Shared by the live counter in the browser and by server-side validation,
 * so both always agree.
 */
export function countWords(text: string | null | undefined): number {
  if (!text) return 0;
  const trimmed = text.trim();
  return trimmed === "" ? 0 : trimmed.split(/\s+/).length;
}

/** True when the text is within the limit. Going over is an error; typing is never blocked. */
export function withinWordLimit(text: string | null | undefined, limit: number): boolean {
  return countWords(text) <= limit;
}
