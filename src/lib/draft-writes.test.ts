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

  it("Review and empty values write nothing", () => {
    expect(draftWrites({ step: 11, sub: null }, {})).toEqual({ applications: {}, cpp: null, category: null });
    expect(draftWrites({ step: 9, sub: null }, {}).cpp).toBeNull();
    expect(draftWrites({ step: 3, sub: "facts" }, {}).category).toBeNull();
  });
});
