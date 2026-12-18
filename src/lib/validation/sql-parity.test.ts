/**
 * Parity between the browser/server rules (checkField, rules.ts) and their
 * SQL port used by the submit function (public.form_check_field). Every
 * field of the form is checked with the same values on both sides, and the
 * error codes must match.
 *
 * Needs the LOCAL Supabase database, so it only runs when asked:
 *   SQL_PARITY=1 npx vitest run src/lib/validation/sql-parity.test.ts
 * (DB_CONTAINER defaults to supabase_db_gs100.)
 */
import { execFileSync } from "node:child_process";
import { describe, expect, it } from "vitest";
import form from "../../../docs/form-content.json";
import { formRules } from "../../../scripts/form-rules.mjs";
import { checkField, type ErrorCode } from "./rules";
import type { Field } from "./form";

type Case = { field: Field; value: unknown; values: Record<string, unknown> };

const words = (n: number) => Array.from({ length: n }, (_, i) => `w${i}`).join(" ");

/** Values that exercise every branch of checkField for a field. */
function valuesFor(f: Field): unknown[] {
  const opts = (f.options ?? []).map((o) => o.value);
  const exclusive = (f.options ?? []).find((o) => o.exclusive)?.value;
  const common: unknown[] = [undefined, null, "", "   ", " \t", "text", 0, -1, 1.5, 2015, 99999, true, false, [], {}];
  const extra: unknown[] = [];
  if (opts.length) extra.push(...opts, "bogus", 99, [opts[0]], [opts[0], opts[1]], ["bogus"], opts);
  if (exclusive !== undefined) extra.push([exclusive], [opts[0], exclusive]);
  if (f.wordLimit) extra.push(words(f.wordLimit), words(f.wordLimit + 1), ` ${words(f.wordLimit)}\n`, `a b ${words(f.wordLimit - 1)}`);
  if (f.type === "email") extra.push("a@b.co", " a@b.co ", "a@b", "a.b@c.org", "a..b@c.org", ".a@b.co", "a@-b.co", "o'neil+x@ex-ample.co.uk");
  if (f.type === "tel")
    extra.push("01234 567890", "+44 20 7946 0000", " +44 1234\n", "+", "+ ", "++44", "44+", "0123-456", "(0)20", "0123a", "+ 44", "١٢٣");
  if (typeof f.min === "number") extra.push(f.min, f.min - 0.01);
  if (typeof f.max === "number") extra.push(f.max, f.max + 0.01);
  if (f.max === "current_year") extra.push(new Date().getFullYear(), new Date().getFullYear() + 1, 1800, 1799, 2000.5);
  return [...common, ...extra];
}

/** Other-field contexts for conditional rules. */
function contextsFor(f: Field): Record<string, unknown>[] {
  const ctx: Record<string, unknown>[] = [{}];
  for (const cond of [f.showWhen, f.requiredWhen]) {
    if (cond) ctx.push({ [cond.field]: cond.equals }, { [cond.field]: "other" });
  }
  if (f.requiredUnless) {
    const { field, equalsOnly } = f.requiredUnless;
    ctx.push({ [field]: equalsOnly }, { [field]: [...equalsOnly, "other"] }, { [field]: [] }, { [field]: "x" });
  }
  return ctx;
}

function allFields(): Field[] {
  const r = formRules(form);
  const out: Field[] = [...r.sections.A, ...r.sections.B, ...r.sections.D, ...r.sections.E, ...r.sections.declarations];
  for (const c of Object.values(r.categories) as { facts: Field[]; applies: Field; stand: Field; star: Field[] }[]) {
    out.push(...c.facts.map((f) => ({ ...f, columns: undefined, lte: undefined })), c.applies, c.stand, ...c.star);
  }
  return out;
}

function tsCode({ field, value, values }: Case): ErrorCode | null {
  let code: ErrorCode | null = null;
  checkField(field, value, values, (c) => {
    code ??= c;
  });
  return code;
}

/** JSON as a jsonb literal; undefined (a missing key) is SQL null. */
const lit = (v: unknown) => (v === undefined ? "null::jsonb" : `$j$${JSON.stringify(v)}$j$::jsonb`);

function sqlCodes(cases: Case[]): (string | null)[] {
  const rows = cases.map((c, i) => `(${i}, ${lit(c.field)}, ${lit(c.value)}, ${lit(c.values)})`).join(",\n");
  const query = `select i || '|' || coalesce(public.form_check_field(f, v, ctx), '') from (values ${rows}) t (i, f, v, ctx) order by i;`;
  const out = execFileSync("docker", ["exec", "-i", process.env.DB_CONTAINER ?? "supabase_db_gs100", "psql", "-U", "postgres", "-tA", "-v", "ON_ERROR_STOP=1"], {
    input: query,
    encoding: "utf8",
    maxBuffer: 64 * 1024 * 1024,
  });
  const codes: (string | null)[] = [];
  for (const line of out.trim().split(/\r?\n/)) {
    const [i, code] = line.split("|");
    codes[Number(i)] = code === "" ? null : code;
  }
  return codes;
}

describe.skipIf(!process.env.SQL_PARITY)("checkField (TypeScript) and form_check_field (SQL) agree", () => {
  it("on every field of the form, with every kind of value", () => {
    const cases: Case[] = [];
    for (const field of allFields()) {
      for (const values of contextsFor(field)) for (const value of valuesFor(field)) cases.push({ field, value, values });
    }
    const sql = sqlCodes(cases);
    const mismatches = cases
      .map((c, i) => ({ id: c.field.id, value: c.value, values: c.values, ts: tsCode(c), sql: sql[i] }))
      .filter((m) => m.ts !== m.sql);
    expect(cases.length).toBeGreaterThan(1000);
    expect(mismatches.slice(0, 10)).toEqual([]);
  });
});
