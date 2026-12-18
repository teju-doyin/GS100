import { describe, expect, it } from "vitest";
import { draftWrites } from "./draft-writes";

describe("draftWrites (PRD 7)", () => {
  it("Parts A, B, D and declarations go to applications", () => {
    expect(draftWrites({ step: 1, sub: null }, { a_business_name: "K" })).toEqual({
      applications: { a_business_name: "K" },
      cpp: null,
      category: null,
    });
    expect(draftWrites({ step: 10, sub: null }, { decl_1: true }).applications).toEqual({ decl_1: true });
  });

  it("Part E goes to its own table, never to applications", () => {
    const w = draftWrites({ step: 9, sub: null }, { e1_join_cpp: "yes" });
    expect(w.cpp).toEqual({ e1_join_cpp: "yes" });
    expect(w.applications).toEqual({});
  });

  it("category sub-steps go to application_categories; evidence_count is never written", () => {
    const w = draftWrites({ step: 4, sub: "stand" }, { where_you_stand: 3 });
    expect(w.category).toEqual({ code: "C2", row: { where_you_stand: 3 } });
    expect(draftWrites({ step: 4, sub: "evidence" }, { evidence_count: 2 }).category).toBeNull();
  });

  it("answers with errors the database can hold are still saved (drafts may be incomplete)", () => {
    const w = draftWrites(
      { step: 1, sub: null },
      { a_business_name: "", a_contact_email: "not-an-email", a_description: "many words" },
      { a_business_name: "required", a_contact_email: "email", a_description: "word_limit" },
    );
    expect(w.applications).toEqual({ a_business_name: "", a_contact_email: "not-an-email", a_description: "many words" });
  });

  it("values the database cannot hold are left out, so the save is never refused over them", () => {
    const w = draftWrites(
      { step: 1, sub: null },
      { a_year_founded: "19x0", a_employees_fte: 2.5, a_sector: "made_up", a_turnover_last12: "lots" },
      { a_year_founded: "invalid", a_sector: "invalid_option", a_turnover_last12: "invalid" },
    );
    expect(w.applications).toEqual({ a_employees_fte: 2.5 });
    const b = draftWrites({ step: 2, sub: null }, { b1_risks: ["other", "none_identified"] }, { b1_risks: "exclusive" });
    expect(b.applications).toEqual({});
    const y = draftWrites({ step: 1, sub: null }, { a_year_founded: 1999.5 }, { a_year_founded: "integer" });
    expect(y.applications).toEqual({});
  });

  it("a field that is not shown is stored as empty (B3's follow-up while B3 is No)", () => {
    expect(draftWrites({ step: 2, sub: null }, { b3_complaint: "no", b3_change: "We changed..." }).applications).toEqual({
      b3_complaint: "no",
      b3_change: null,
    });
    expect(draftWrites({ step: 2, sub: null }, { b3_complaint: "yes", b3_change: "We changed..." }).applications).toEqual({
      b3_complaint: "yes",
      b3_change: "We changed...",
    });
  });

  it("Review and empty values write nothing", () => {
    expect(draftWrites({ step: 11, sub: null }, {})).toEqual({ applications: {}, cpp: null, category: null });
    expect(draftWrites({ step: 9, sub: null }, {}).cpp).toBeNull();
    expect(draftWrites({ step: 3, sub: "facts" }, {}).category).toBeNull();
  });
});

describe("draftWrites: category C2", () => {
  it("facts cells are stored as numbers or empty; text, unknown rows and columns are left out", () => {
    const w = draftWrites(
      { step: 4, sub: "facts" },
      { figures: { "C2.1": { ago_36m: 6, now: "six", extra: 1 }, "C2.9": { now: 1 }, "C2.2": { now: 2 } } },
      { "figures.C2.1.now": "invalid" },
    );
    expect(w.category).toEqual({
      code: "C2",
      row: { figures: { "C2.1": { ago_36m: 6, now: null }, "C2.2": { ago_36m: null, now: 2 } } },
    });
  });

  it("the entry switch writes entered to the category row (PRD 5.2)", () => {
    expect(draftWrites({ step: 4, sub: null }, { entered: false }).category).toEqual({ code: "C2", row: { entered: false } });
  });

  it("where you stand and the STAR answers go to the category row", () => {
    expect(draftWrites({ step: 4, sub: "stand" }, { where_you_stand: 2 }).category?.row).toEqual({ where_you_stand: 2 });
    expect(draftWrites({ step: 4, sub: "star" }, { star_situation: "S" }).category?.row).toEqual({ star_situation: "S" });
  });
});
