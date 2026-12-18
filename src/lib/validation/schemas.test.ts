/**
 * One test (or one generated test per field) for every validation rule in
 * docs/form-content.json. Fields are read from the JSON, so a field added
 * there is covered here automatically.
 */
import { describe, expect, it } from "vitest";
import type { z } from "zod";
import {
  CATEGORY_CODES,
  type CategoryCode,
  categoryDef,
  declarationFields,
  partAFields,
  partBFields,
  partDFields,
  partEFields,
  subStep,
} from "./form";
import { softWarning } from "./rules";
import {
  categorySchemas,
  categorySubStepSchemas,
  declarationsSchema,
  fieldErrors,
  partASchema,
  partBSchema,
  partDSchema,
  partESchema,
  stepSchemas,
  submissionSchema,
} from "./schemas";
import {
  notEntered,
  validApplication,
  validCategory,
  validDeclarations,
  validPartA,
  validPartB,
  validPartD,
  words,
} from "./test-fixtures";

/** Errors as { path: code }, or {} when valid. */
function errorsOf(schema: z.ZodType, value: unknown) {
  const r = schema.safeParse(value);
  return r.success ? {} : fieldErrors(r.error);
}

const withField = (base: Record<string, unknown>, id: string, value: unknown) => ({ ...base, [id]: value });

// ---------------------------------------------------------------------------
describe("valid application passes every step", () => {
  const app = validApplication();
  const cases: [keyof typeof stepSchemas, unknown][] = [
    ["A", app.A],
    ["B", app.B],
    ["D", app.D],
    ["E", app.E],
    ["declarations", app.declarations],
    ["review", app],
    ...CATEGORY_CODES.map((c) => [c, app.categories[c]] as [CategoryCode, unknown]),
  ];
  for (const [step, value] of cases) {
    it(step, () => {
      expect(errorsOf(stepSchemas[step], value)).toEqual({});
    });
  }

  it("one schema per step in form-content.json", () => {
    expect(Object.keys(stepSchemas).sort()).toEqual(
      ["A", "B", "C1", "C2", "C3", "C4", "C5", "D", "E", "declarations", "review"].sort(),
    );
  });
});

// ---------------------------------------------------------------------------
describe("required", () => {
  const requiredA = partAFields.filter((f) => f.required && f.type !== "checkbox");
  it.each(requiredA.map((f) => [f.id]))("Part A %s is required", (id) => {
    for (const empty of [undefined, null, "", "   "]) {
      expect(errorsOf(partASchema, withField(validPartA(), id, empty))).toEqual({ [id]: "required" });
    }
  });

  it("Part A a_nominated_by is optional", () => {
    expect(errorsOf(partASchema, withField(validPartA(), "a_nominated_by", ""))).toEqual({});
  });

  it("B3 is required", () => {
    expect(errorsOf(partBSchema, withField(validPartB(), "b3_complaint", null))).toEqual({ b3_complaint: "required" });
  });

  it("Part D is optional", () => {
    expect(errorsOf(partDSchema, { d_anything_else: "" })).toEqual({});
    expect(errorsOf(partDSchema, {})).toEqual({});
  });

  it("Part E is optional", () => {
    expect(errorsOf(partESchema, {})).toEqual({});
    expect(errorsOf(partESchema, { e1_join_cpp: null, e2_seek_capital: null })).toEqual({});
  });

  it.each(CATEGORY_CODES.map((c) => [c]))("%s Where you stand is required", (c) => {
    expect(errorsOf(categorySchemas[c], { ...validCategory(c), where_you_stand: null })).toEqual({
      where_you_stand: "required",
    });
  });

  it.each(CATEGORY_CODES.flatMap((c) => (["star_situation", "star_task", "star_action", "star_result"] as const).map((k) => [c, k])))(
    "%s %s (STAR) is required",
    (c, key) => {
      expect(errorsOf(categorySchemas[c as CategoryCode], { ...validCategory(c as CategoryCode), [key]: "" })).toEqual({
        [key]: "required",
      });
    },
  );
});

// ---------------------------------------------------------------------------
describe("conditional rules (Part B)", () => {
  it("B2 is required when risks are ticked", () => {
    const b = { ...validPartB(), b1_risks: ["pay_and_progression"], b2_mitigation: "" };
    expect(errorsOf(partBSchema, b)).toEqual({ b2_mitigation: "required" });
  });

  it("B2 is not required when only None identified is ticked (requiredUnless)", () => {
    const b = { ...validPartB(), b1_risks: ["none_identified"], b2_mitigation: "" };
    expect(errorsOf(partBSchema, b)).toEqual({});
  });

  it("B3 follow-up is required when B3 = Yes (requiredWhen)", () => {
    const b = { ...validPartB(), b3_complaint: "yes", b3_change: "" };
    expect(errorsOf(partBSchema, b)).toEqual({ b3_change: "required" });
  });

  it("B3 follow-up is ignored when B3 = No (showWhen)", () => {
    const b = { ...validPartB(), b3_complaint: "no", b3_change: words(500) };
    expect(errorsOf(partBSchema, b)).toEqual({});
  });

  it("E3 is ignored unless E2 = Yes (showWhen)", () => {
    expect(errorsOf(partESchema, { e2_seek_capital: "no", e3_amount: "nonsense" })).toEqual({});
    expect(errorsOf(partESchema, { e2_seek_capital: "yes", e3_amount: "nonsense" })).toEqual({ e3_amount: "invalid_option" });
    expect(errorsOf(partESchema, { e2_seek_capital: "yes", e3_amount: "200k_to_2m" })).toEqual({});
  });
});

// ---------------------------------------------------------------------------
describe("word limits (PRD 5.4)", () => {
  const sections = [
    { name: "A", schema: partASchema, base: validPartA, fields: partAFields },
    { name: "B", schema: partBSchema, base: () => ({ ...validPartB(), b3_complaint: "yes", b3_change: "We changed it." }), fields: partBFields },
    { name: "D", schema: partDSchema, base: validPartD, fields: partDFields },
  ];
  for (const s of sections) {
    for (const f of s.fields.filter((x) => x.wordLimit)) {
      it(`${f.id}: ${f.wordLimit} words allowed, ${f.wordLimit! + 1} refused`, () => {
        expect(errorsOf(s.schema, withField(s.base(), f.id, words(f.wordLimit!)))).toEqual({});
        expect(errorsOf(s.schema, withField(s.base(), f.id, words(f.wordLimit! + 1)))).toEqual({ [f.id]: "word_limit" });
      });
    }
  }

  const keyFor = { S: "star_situation", T: "star_task", A: "star_action", R: "star_result" } as const;
  for (const c of CATEGORY_CODES) {
    for (const f of subStep(c, "star").fields) {
      const key = keyFor[f.letter!];
      it(`${f.id} (${c} ${key}): ${f.wordLimit} words allowed, one more refused`, () => {
        expect(errorsOf(categorySchemas[c], { ...validCategory(c), [key]: words(f.wordLimit!) })).toEqual({});
        expect(errorsOf(categorySchemas[c], { ...validCategory(c), [key]: words(f.wordLimit! + 1) })).toEqual({
          [key]: "word_limit",
        });
      });
    }
  }
});

// ---------------------------------------------------------------------------
describe("Part A formats and ranges (PRD 6.1)", () => {
  const thisYear = new Date().getFullYear();

  it("email must be an email address", () => {
    expect(errorsOf(partASchema, withField(validPartA(), "a_contact_email", "not-an-email"))).toEqual({ a_contact_email: "email" });
    expect(errorsOf(partASchema, withField(validPartA(), "a_contact_email", " a@b.co "))).toEqual({});
  });

  it("phone number: digits, spaces and a leading + only (decision 51)", () => {
    const err = (v: unknown) => errorsOf(partASchema, withField(validPartA(), "a_contact_phone", v));
    for (const ok of ["01234 567890", "+44 20 7946 0000", " +441234567890 ", "07700900000"]) expect(err(ok), ok).toEqual({});
    for (const bad of ["+", "+ ", "++44", "44+", "0123-456 789", "(0)20 7946", "0123a", "phone", "+44.20"])
      expect(err(bad), bad).toEqual({ a_contact_phone: "phone" });
    expect(err("")).toEqual({ a_contact_phone: "required" });
  });

  it("year founded: 1800 to the current year, whole number", () => {
    const err = (v: unknown) => errorsOf(partASchema, withField(validPartA(), "a_year_founded", v));
    expect(err(1800)).toEqual({});
    expect(err(thisYear)).toEqual({});
    expect(err(1799)).toEqual({ a_year_founded: "min" });
    expect(err(thisYear + 1)).toEqual({ a_year_founded: "max" });
    expect(err(2015.5)).toEqual({ a_year_founded: "integer" });
    expect(err("2015")).toEqual({ a_year_founded: "invalid" });
  });

  it.each([["a_employees_fte"], ["a_turnover_last12"], ["a_turnover_prev12"]])("%s cannot be negative", (id) => {
    expect(errorsOf(partASchema, withField(validPartA(), id, -1))).toEqual({ [id]: "min" });
    expect(errorsOf(partASchema, withField(validPartA(), id, 0))).toEqual({});
  });

  it("numbers must be numbers", () => {
    expect(errorsOf(partASchema, withField(validPartA(), "a_employees_fte", "ten"))).toEqual({ a_employees_fte: "invalid" });
    expect(errorsOf(partASchema, withField(validPartA(), "a_employees_fte", Number.NaN))).toEqual({ a_employees_fte: "invalid" });
  });

  it("text fields must be text", () => {
    expect(errorsOf(partASchema, withField(validPartA(), "a_business_name", 42))).toEqual({ a_business_name: "invalid" });
  });

  it("employees outside 5 to 250 is a soft warning, not an error", () => {
    const field = partAFields.find((f) => f.id === "a_employees_fte")!;
    expect(errorsOf(partASchema, withField(validPartA(), "a_employees_fte", 4))).toEqual({});
    expect(errorsOf(partASchema, withField(validPartA(), "a_employees_fte", 251))).toEqual({});
    expect(softWarning(field, 4)).toBe(field.softWarning!.message);
    expect(softWarning(field, 251)).toBe(field.softWarning!.message);
    expect(softWarning(field, 5)).toBeNull();
    expect(softWarning(field, 250)).toBeNull();
  });

  it("eligibility must be confirmed", () => {
    expect(errorsOf(partASchema, withField(validPartA(), "a_eligible", false))).toEqual({ a_eligible: "must_be_true" });
    expect(errorsOf(partASchema, withField(validPartA(), "a_eligible", "yes"))).toEqual({ a_eligible: "invalid" });
  });
});

// ---------------------------------------------------------------------------
describe("option codes: only values from form-content.json (stored as codes, never labels)", () => {
  const singleSelects = [
    { schema: partASchema, base: validPartA, fields: partAFields },
    { schema: partBSchema, base: () => ({ ...validPartB(), b3_change: "We changed it." }), fields: partBFields },
    { schema: partESchema, base: () => ({ e2_seek_capital: "yes" }), fields: partEFields },
  ].flatMap((s) => s.fields.filter((f) => f.type === "single_select").map((f) => ({ ...s, f })));

  it.each(singleSelects.map((s) => [s.f.id, s]))("%s refuses a label or unknown code", (_id, s) => {
    const label = s.f.options![0].label;
    expect(errorsOf(s.schema, withField(s.base(), s.f.id, label))).toEqual({ [s.f.id]: "invalid_option" });
    for (const o of s.f.options!) expect(errorsOf(s.schema, withField(s.base(), s.f.id, o.value))).toEqual({});
  });

  it.each(CATEGORY_CODES.map((c) => [c]))("%s Where you stand accepts 1 to 4 only", (c) => {
    const err = (v: unknown) => errorsOf(categorySchemas[c], { ...validCategory(c), where_you_stand: v });
    for (const v of [1, 2, 3, 4]) expect(err(v)).toEqual({});
    expect(err(0)).toEqual({ where_you_stand: "invalid_option" });
    expect(err(5)).toEqual({ where_you_stand: "invalid_option" });
    expect(err("3")).toEqual({ where_you_stand: "invalid_option" });
  });
});

// ---------------------------------------------------------------------------
describe("tick-all-that-apply groups (PRD 5.5)", () => {
  const b1 = partBFields.find((f) => f.id === "b1_risks")!;

  it("B1 needs at least one tick", () => {
    expect(errorsOf(partBSchema, { ...validPartB(), b1_risks: [] })).toEqual({ b1_risks: "min_selected" });
  });
  it("B1 None identified cannot be ticked with others", () => {
    expect(errorsOf(partBSchema, { ...validPartB(), b1_risks: ["none_identified", "other"] })).toEqual({ b1_risks: "exclusive" });
  });
  it("B1 refuses unknown codes", () => {
    expect(errorsOf(partBSchema, { ...validPartB(), b1_risks: [b1.options![0].label] })).toEqual({ b1_risks: "invalid_option" });
  });
  it("B1 must be a list", () => {
    expect(errorsOf(partBSchema, { ...validPartB(), b1_risks: "other" })).toEqual({ b1_risks: "invalid" });
  });

  for (const c of CATEGORY_CODES) {
    const f = subStep(c, "applies").fields[0];
    const none = f.options!.find((o) => o.exclusive)!.value;
    const other = f.options!.find((o) => !o.exclusive)!.value;
    it(`${f.code} needs at least one tick`, () => {
      expect(errorsOf(categorySchemas[c], { ...validCategory(c), applies: [] })).toEqual({ applies: "min_selected" });
    });
    it(`${f.code} "None of these" is exclusive, and valid alone`, () => {
      expect(errorsOf(categorySchemas[c], { ...validCategory(c), applies: [none, other] })).toEqual({ applies: "exclusive" });
      expect(errorsOf(categorySchemas[c], { ...validCategory(c), applies: [none] })).toEqual({});
    });
    it(`${f.code} refuses another category's codes`, () => {
      const foreign = CATEGORY_CODES.filter((x) => x !== c).map((x) => subStep(x, "applies").fields[0].options![0].value)[0];
      expect(errorsOf(categorySchemas[c], { ...validCategory(c), applies: [foreign] })).toEqual({ applies: "invalid_option" });
    });
  }
});

// ---------------------------------------------------------------------------
describe("facts and figures (PRD 6.3)", () => {
  for (const c of CATEGORY_CODES) {
    const rows = subStep(c, "facts").fields;
    const facts = categorySubStepSchemas[c].facts;
    const figuresWith = (code: string, col: string, value: unknown) => {
      const fig = validCategory(c).figures as Record<string, Record<string, unknown>>;
      return { figures: { ...fig, [code]: { ...fig[code], [col]: value } } };
    };

    for (const row of rows) {
      for (const col of row.columns!) {
        if (row.required) {
          it(`${row.code} ${col} is required`, () => {
            expect(errorsOf(facts, figuresWith(row.code!, col, null))).toEqual({ [`figures.${row.code}.${col}`]: "required" });
          });
        } else {
          it(`${row.code} ${col} is optional`, () => {
            expect(errorsOf(facts, figuresWith(row.code!, col, null))).toEqual({});
          });
        }

        if (typeof row.min === "number") {
          it(`${row.code} ${col} cannot be below ${row.min}`, () => {
            // A negative total may also put its "of whom" row over it (lte); only this row's error matters here.
            expect(errorsOf(facts, figuresWith(row.code!, col, row.min! - 1))).toMatchObject({ [`figures.${row.code}.${col}`]: "min" });
          });
        } else {
          it(`${row.code} ${col} may be negative (no minimum)`, () => {
            expect(errorsOf(facts, figuresWith(row.code!, col, -5))).toEqual({});
          });
        }

        if (typeof row.max === "number") {
          it(`${row.code} ${col} cannot exceed ${row.max}`, () => {
            expect(errorsOf(facts, figuresWith(row.code!, col, row.max! as number))).toEqual({});
            expect(errorsOf(facts, figuresWith(row.code!, col, (row.max as number) + 1))).toEqual({
              [`figures.${row.code}.${col}`]: "max",
            });
          });
        }

        it(`${row.code} ${col} must be a number`, () => {
          expect(errorsOf(facts, figuresWith(row.code!, col, "five"))).toEqual({ [`figures.${row.code}.${col}`]: "invalid" });
        });

        if (row.lte) {
          const total = rows.find((r) => r.id === row.lte)!;
          it(`${row.code} ${col} cannot exceed ${total.code} in the same column`, () => {
            // total is 10 in the fixture
            expect(errorsOf(facts, figuresWith(row.code!, col, 10))).toEqual({});
            expect(errorsOf(facts, figuresWith(row.code!, col, 11))).toEqual({ [`figures.${row.code}.${col}`]: "lte" });
          });
          it(`${row.code} ${col} "of whom" rule waits for ${total.code} to be filled`, () => {
            const fig = validCategory(c).figures as Record<string, Record<string, unknown>>;
            const value = { figures: { ...fig, [total.code!]: { ...fig[total.code!], [col]: null }, [row.code!]: { ...fig[row.code!], [col]: 99 } } };
            expect(errorsOf(facts, value)).toEqual({ [`figures.${total.code}.${col}`]: "required" });
          });
        }
      }
    }

    it(`${c} refuses figures for questions it does not have`, () => {
      expect(errorsOf(facts, { figures: { ...validCategory(c).figures, "C9.9": { now: 1 } } })).toEqual({
        "figures.C9.9": "unknown_field",
      });
    });
    it(`${c} figures must be an object`, () => {
      expect(errorsOf(facts, { figures: [1, 2] })).toEqual({ figures: "invalid" });
    });
  }
});

// ---------------------------------------------------------------------------
describe("evidence (PRD 5.6)", () => {
  it.each(CATEGORY_CODES.map((c) => [c]))("%s needs at least one item", (c) => {
    const ev = categorySubStepSchemas[c].evidence;
    expect(errorsOf(ev, { evidence_count: 0 })).toEqual({ evidence_count: "min_items" });
    expect(errorsOf(ev, { evidence_count: 1 })).toEqual({});
    expect(errorsOf(ev, { evidence_count: undefined })).toEqual({ evidence_count: "invalid" });
  });

  it("the maximum is left to the database trigger, not duplicated here", () => {
    expect(errorsOf(categorySubStepSchemas.C1.evidence, { evidence_count: 4 })).toEqual({});
  });
});

// ---------------------------------------------------------------------------
describe("category entry (PRD 5.2)", () => {
  it.each(CATEGORY_CODES.map((c) => [c]))("%s not entered: Where you stand only is validated (decision 40)", (c) => {
    expect(errorsOf(categorySchemas[c], notEntered())).toEqual({});
    expect(errorsOf(categorySchemas[c], { ...notEntered(), figures: "junk", applies: ["x"], evidence_count: 0 })).toEqual({});
    expect(errorsOf(categorySchemas[c], { entered: false })).toEqual({ where_you_stand: "required" });
    expect(errorsOf(categorySchemas[c], { entered: false, where_you_stand: null })).toEqual({ where_you_stand: "required" });
    expect(errorsOf(categorySchemas[c], { entered: false, where_you_stand: 5 })).toEqual({ where_you_stand: "invalid_option" });
  });

  it("entered must be true or false", () => {
    expect(errorsOf(categorySchemas.C1, { ...validCategory("C1"), entered: undefined })).toEqual({ entered: "invalid" });
  });

  it("every sub-step reports under its own field", () => {
    const empty = { entered: true, figures: {}, applies: [], where_you_stand: null, evidence_count: 0 };
    const errs = errorsOf(categorySchemas.C2, empty);
    expect(errs).toMatchObject({
      "figures.C2.1.ago_36m": "required",
      applies: "min_selected",
      where_you_stand: "required",
      star_situation: "required",
      evidence_count: "min_items",
    });
  });

  it("categories in form-content.json are C1 to C5", () => {
    expect(CATEGORY_CODES.map((c) => categoryDef(c).code)).toEqual(["C1", "C2", "C3", "C4", "C5"]);
  });
});

// ---------------------------------------------------------------------------
describe("declarations (PRD 6.11)", () => {
  const required = declarationFields.filter((f) => f.required).map((f) => f.id);
  const optional = declarationFields.filter((f) => !f.required).map((f) => f.id);

  it("five required declarations", () => {
    expect(required).toEqual(["decl_1", "decl_2", "decl_3", "decl_4", "decl_5"]);
  });

  it.each(required.map((id) => [id]))("%s must be ticked", (id) => {
    expect(errorsOf(declarationsSchema, withField(validDeclarations(), id, false))).toEqual({ [id]: "must_be_true" });
    expect(errorsOf(declarationsSchema, withField(validDeclarations(), id, undefined))).toEqual({ [id]: "must_be_true" });
  });

  it.each(optional.map((id) => [id]))("%s is optional", (id) => {
    expect(errorsOf(declarationsSchema, withField(validDeclarations(), id, false))).toEqual({});
  });
});

// ---------------------------------------------------------------------------
describe("unknown fields are refused (server never stores stray keys)", () => {
  it.each([
    ["A", partASchema, validPartA()],
    ["B", partBSchema, validPartB()],
    ["D", partDSchema, validPartD()],
    ["E", partESchema, {}],
    ["declarations", declarationsSchema, validDeclarations()],
  ] as const)("%s", (_name, schema, base) => {
    expect(errorsOf(schema, { ...base, status: "submitted" })).toEqual({ status: "unknown_field" });
  });
});

// ---------------------------------------------------------------------------
describe("submission (PRD 5.8)", () => {
  it("needs at least one category entered", () => {
    const app = validApplication();
    for (const c of CATEGORY_CODES) app.categories[c] = notEntered();
    expect(errorsOf(submissionSchema, app)).toEqual({ categories: "categories_count" });
  });

  it("one category entered is enough", () => {
    const app = validApplication();
    for (const c of CATEGORY_CODES.slice(1)) app.categories[c] = notEntered();
    expect(errorsOf(submissionSchema, app)).toEqual({});
  });

  it("a category not entered still needs Where you stand (decision 40)", () => {
    const app = validApplication();
    app.categories.C3 = { entered: false } as ReturnType<typeof notEntered>;
    expect(errorsOf(submissionSchema, app)).toEqual({ "categories.C3.where_you_stand": "required" });
  });

  it("an invalid section blocks submission, reported under its step", () => {
    const app = validApplication();
    app.A.a_website = "";
    app.categories.C3 = { ...validCategory("C3"), evidence_count: 0 };
    app.declarations.decl_5 = false;
    expect(errorsOf(submissionSchema, app)).toEqual({
      "A.a_website": "required",
      "categories.C3.evidence_count": "min_items",
      "declarations.decl_5": "must_be_true",
    });
  });
});
