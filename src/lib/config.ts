/**
 * Programme config (PRD 9.4), read from docs/form-content.json.
 * Never hard-code these values elsewhere: import them from here.
 *
 * The JSON is checked when this module loads, so a bad edit fails at
 * start-up instead of showing wrong dates or limits to applicants.
 * Contains no secrets; safe to use on the server and in the browser.
 */
import { z } from "zod";
import form from "@/content/form-public.json";

/** Text not decided yet, e.g. "[TBC]" or "[TBC: wording]". Show as-is, never invent. */
export function isTbc(value: string | null | undefined): boolean {
  return typeof value === "string" && /^\[TBC\b/.test(value.trim());
}

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD");

const ConfigSchema = z.object({
  programmeName: z.string().min(1),
  programmeNameFallback: z.string().min(1),
  listSize: z.number().int().positive(),
  pilotListSize: z.number().int().positive(),
  /** null until the new dates are set; the days-left counter and "Closes" line stay hidden. */
  closingDate: isoDate.nullable(),
  /** An email address, or "[TBC]" until it is decided. */
  contactEmail: z.union([z.email(), z.string().refine(isTbc, "Use an email or [TBC]")]),
  keyDates: z.array(z.object({ date: isoDate, label: z.string().min(1) })),
  evidence: z.object({
    perCategory: z.boolean(),
    minItems: z.number().int().nonnegative(),
    maxItems: z.number().int().positive(),
    maxTotalBytes: z.number().int().positive(),
    gaugeWarnAt: z.number().gt(0).lt(1),
    acceptedTypes: z.array(z.string().min(1)).min(1),
  }),
  minCategoriesEntered: z.number().int().positive(),
  maxCategoriesEntered: z.number().int().positive(),
});

export type ProgrammeConfig = z.infer<typeof ConfigSchema> & {
  /** Word limit by field id, e.g. { a_description: 50, c2_star_s: 100 } (PRD 5.4). */
  wordLimits: Readonly<Record<string, number>>;
};

/** Every field with a wordLimit, found anywhere in the form definition. */
function collectWordLimits(node: unknown, out: Record<string, number> = {}): Record<string, number> {
  if (Array.isArray(node)) {
    node.forEach((n) => collectWordLimits(n, out));
  } else if (node && typeof node === "object") {
    const obj = node as Record<string, unknown>;
    if (typeof obj.id === "string" && typeof obj.wordLimit === "number") out[obj.id] = obj.wordLimit;
    Object.values(obj).forEach((v) => collectWordLimits(v, out));
  }
  return out;
}

/** Exported for tests; the app uses `config` below. */
export function parseConfig(formContent: { config: unknown }): ProgrammeConfig {
  const result = ConfigSchema.safeParse(formContent.config);
  if (!result.success) {
    throw new Error(`docs/form-content.json "config" is invalid:\n${z.prettifyError(result.error)}`);
  }
  return Object.freeze({ ...result.data, wordLimits: Object.freeze(collectWordLimits(formContent)) });
}

export const config: ProgrammeConfig = parseConfig(form);

/**
 * Canonical site URL (PRD 9.5.1), e.g. "https://example.co.uk". [TBC] until the
 * domain clears the IP check, so it comes from NEXT_PUBLIC_SITE_URL rather
 * than form-content.json. null when unset: canonical and og:url are left out.
 */
export const siteUrl: URL | null = (() => {
  const raw = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (!raw) return null;
  const parsed = z.url({ protocol: /^https?$/ }).safeParse(raw);
  if (!parsed.success) throw new Error(`NEXT_PUBLIC_SITE_URL is not a valid http(s) URL: ${raw}`);
  return new URL(parsed.data);
})();

/**
 * The date of the key date whose label starts with `labelStart`, e.g.
 * keyDate("List announced") → "2027-03-08". null when it is not set.
 */
export function keyDate(labelStart: string, cfg: Pick<ProgrammeConfig, "keyDates"> = config): string | null {
  return cfg.keyDates.find((d) => d.label.startsWith(labelStart))?.date ?? null;
}

/** "2027-03-08" → "8 March 2027" (PRD 9.5.7). Date-only, so no time-zone shift. */
export function formatDate(iso: string): string {
  const parsed = isoDate.safeParse(iso);
  if (!parsed.success) throw new Error(`Not a YYYY-MM-DD date: ${iso}`);
  const [y, m, d] = iso.split("-").map(Number);
  return new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(
    new Date(Date.UTC(y, m - 1, d)),
  );
}
