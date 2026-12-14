/**
 * Evidence gauge and sizes (PRD 5.6). The database enforces the limits; these
 * only describe them to the applicant.
 */
const MB = 1024 * 1024;

/** "0.5", "9.5", "10": megabytes to one decimal place, no trailing ".0". */
export function mb(bytes: number): string {
  const v = Math.round((bytes / MB) * 10) / 10;
  return Number.isInteger(v) ? String(v) : v.toFixed(1);
}

/** Whole megabytes of a limit (10485760 → 10). */
export function wholeMb(bytes: number): number {
  return Math.round(bytes / MB);
}

/** "184 KB" under 1 MB, otherwise "1.2 MB" (screen 04 file details). */
export function fileSize(bytes: number): string {
  if (bytes < MB) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${mb(bytes)} MB`;
}

/** Bar colour (PRD 5.6): blue below the warning share, gold from it, red at 100%. */
export type GaugeLevel = "ok" | "warn" | "full";

export function gaugeLevel(usedBytes: number, maxBytes: number, warnAt: number): GaugeLevel {
  if (maxBytes <= 0 || usedBytes >= maxBytes) return "full";
  return usedBytes / maxBytes >= warnAt ? "warn" : "ok";
}

/** Does adding this file keep the category within its total? */
export function fits(usedBytes: number, fileBytes: number, maxBytes: number): boolean {
  return usedBytes + fileBytes <= maxBytes;
}

/** PRD 5.6: links must start with http:// or https:// (same rule as the server). */
export function isLink(text: string): boolean {
  return /^https?:\/\/\S+$/i.test(text.trim());
}
