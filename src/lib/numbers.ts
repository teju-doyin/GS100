/**
 * Number fields (year, employees, turnover) are typed as text, so nothing
 * the applicant types is lost or blocked. What they type becomes the value
 * the shared schemas check:
 *   ""                     → null    ("required" if the field is required)
 *   "1,250,000" / "22.5"   → number  (thousands commas and spaces allowed)
 *   anything else          → the text as typed ("invalid")
 */
export function parseNumberInput(text: string): number | string | null {
  const trimmed = text.trim();
  if (trimmed === "") return null;
  const plain = trimmed.replace(/(?<=\d)[,\s](?=\d{3}(\D|$))/g, "");
  return /^-?\d+(\.\d+)?$/.test(plain) ? Number(plain) : trimmed;
}

/**
 * Facts and figures cells accept numbers only (decision 38): as the applicant
 * types or pastes, everything but digits and the first decimal point is
 * dropped. A minus sign is kept only at the start, and only where the row
 * allows negative values (C3.3). The server still checks every value.
 */
export function numbersOnly(text: string, allowNegative: boolean): string {
  const negative = allowNegative && text.trimStart().startsWith("-");
  const [whole, ...rest] = text.replace(/[^\d.]/g, "").split(".");
  const kept = rest.length ? `${whole}.${rest.join("")}` : whole;
  return (negative ? "-" : "") + kept;
}

/** The text to show for a stored value. */
export function numberInputText(value: unknown): string {
  if (typeof value === "number") return String(value);
  return typeof value === "string" ? value : "";
}
