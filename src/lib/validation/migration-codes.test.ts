/**
 * The migration hard-codes option codes in CHECK constraints. This test keeps
 * them in step with docs/form-content.json: every code the form can send must
 * be accepted by the database.
 */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { CATEGORY_CODES, partAFields, partBFields, partEFields, subStep } from "./form";

const sql = readFileSync(new URL("../../../supabase/migrations/20261213120000_application_answers.sql", import.meta.url), "utf8");
const quoted = (v: string | number) => `'${v}'`;

describe("migration option codes match form-content.json", () => {
  const selects = [...partAFields, ...partBFields, ...partEFields].filter(
    (f) => f.type === "single_select" || f.type === "multiselect",
  );

  it.each(selects.map((f) => [f.id, f]))("%s", (_id, f) => {
    for (const o of f.options!) expect(sql).toContain(quoted(o.value));
  });

  it.each(CATEGORY_CODES.map((c) => [c]))("%s 'what applies' codes and figure codes", (c) => {
    for (const o of subStep(c, "applies").fields[0].options!) expect(sql).toContain(quoted(o.value));
    for (const row of subStep(c, "facts").fields) expect(sql).toContain(quoted(row.code!));
  });
});
