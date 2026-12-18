/**
 * Tick-all-that-apply groups (PRD 5.5): an exclusive option ("None of these",
 * "None identified") clears every other tick, and ticking any other option
 * clears the exclusive one.
 */
export type OptionDef = { value: string; exclusive?: boolean };

export function toggleOption(
  selected: readonly string[],
  value: string,
  checked: boolean,
  options: readonly OptionDef[],
): string[] {
  if (!checked) return selected.filter((v) => v !== value);

  const isExclusive = options.some((o) => o.value === value && o.exclusive);
  if (isExclusive) return [value];

  const exclusiveValues = new Set(options.filter((o) => o.exclusive).map((o) => o.value));
  const kept = selected.filter((v) => v !== value && !exclusiveValues.has(v));
  return [...kept, value];
}
