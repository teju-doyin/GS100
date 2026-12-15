/**
 * The validation rules of docs/form-content.json, in the shape the submit
 * database function reads (public.form_rules, PRD 5.8). Only what the
 * rules need: ids, types, required, conditions, limits and option codes. No
 * wording, no spectrum, no review anchors.
 *
 * The migration that creates or updates public.form_rules embeds this JSON
 * between $rules$ markers. src/lib/validation/form-rules.test.ts fails when
 * the latest migration's copy differs from the JSON. When the form's rules
 * change, add a migration with:
 *
 *   node scripts/form-rules.mjs > rules.json
 *   update public.form_rules set rules = $rules$<contents>$rules$::jsonb, updated_at = now();
 *
 * Run: node scripts/form-rules.mjs   (prints the rules JSON)
 */
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const RULE_KEYS = [
  "id",
  "type",
  "required",
  "options",
  "min",
  "max",
  "wordLimit",
  "minSelected",
  "showWhen",
  "requiredWhen",
  "requiredUnless",
];

/** A field's rule keys only; options as { value, exclusive }. */
function rule(field) {
  const out = {};
  for (const key of RULE_KEYS) {
    if (!(key in field)) continue;
    out[key] =
      key === "options" ? field.options.map((o) => (o.exclusive ? { value: o.value, exclusive: true } : { value: o.value })) : field[key];
  }
  return out;
}

/** Group fields (turnover, main contact) contribute their child fields. */
const flatten = (fields) => fields.flatMap((f) => (f.type === "group" && f.fields ? f.fields : [f]));

const STAR_COLUMNS = { S: "star_situation", T: "star_task", A: "star_action", R: "star_result" };

export function formRules(form) {
  const steps = Object.fromEntries(form.steps.map((s, i) => [s.key === "review" ? "review" : s.key, i + 1]));
  const sub = (c, key) => c.subSteps.find((s) => s.key === key);
  const categories = Object.fromEntries(
    form.categories.map((c) => {
      const facts = sub(c, "facts").fields;
      const codeOf = (id) => facts.find((r) => r.id === id)?.code;
      return [
        c.code,
        {
          facts: facts.map((r) => ({ ...rule(r), code: r.code, columns: r.columns, ...(r.lte ? { lte: codeOf(r.lte) } : {}) })),
          applies: { ...rule(sub(c, "applies").fields[0]), column: "applies" },
          stand: { ...rule(sub(c, "stand").fields[0]), column: "where_you_stand" },
          star: sub(c, "star").fields.map((f) => ({ ...rule(f), column: STAR_COLUMNS[f.letter] })),
          evidence: { minItems: sub(c, "evidence").fields[0].minItems },
        },
      ];
    }),
  );
  return {
    version: form.meta.version,
    steps,
    sections: {
      A: flatten(form.partA.fields).map(rule),
      B: flatten(form.partB.fields).map(rule),
      D: flatten(form.partD.fields).map(rule),
      E: flatten(form.partE.fields).map(rule),
      declarations: [...form.declarations.required.items, ...form.declarations.optional.items].map((i) => ({
        id: i.id,
        type: "checkbox",
        required: i.required,
      })),
    },
    categories,
    categoriesEntered: { min: form.config.minCategoriesEntered, max: form.config.maxCategoriesEntered },
  };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const form = JSON.parse(readFileSync(new URL("../docs/form-content.json", import.meta.url), "utf8"));
  console.log(JSON.stringify(formRules(form), null, 2));
}
