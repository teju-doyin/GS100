import { describe, expect, it } from "vitest";
import form from "../../../docs/form-content.json";
import content from "../../../docs/report-content.json";
import { keyDate } from "@/lib/config";
import { buildReport, fill, fillPage, submittedDate, type FormContent, type ReportContent, type ReportInput } from "./report";

const sources = {
  form: form as unknown as FormContent,
  content: content as unknown as ReportContent,
  listAnnouncementDate: "8 March 2027",
};

/** Positions for all five categories (decision 40): the ones given, the rest at the overall position. */
const input = (positions: Record<string, number>, overall: number, highest: number): ReportInput => ({
  businessName: "Test Business Ltd",
  submittedAt: "2027-01-14T10:00:00+00:00",
  spectrum: { overall, highest, positions: { C1: overall, C2: overall, C3: overall, C4: overall, C5: overall, ...positions } },
});

const statement = (code: string, n: number) =>
  (form.categories.find((c) => c.code === code)!.subSteps.find((s) => s.key === "stand")!.fields[0] as { options: { value: number; label: string }[] }).options.find((o) => o.value === n)!.label;

const label = (n: number) => form.spectrum.levels.find((l) => l.value === n)!.label;

/** Every string in a value, deeply. */
const strings = (v: unknown): string[] =>
  typeof v === "string" ? [v] : v && typeof v === "object" ? Object.values(v).flatMap(strings) : [];

describe("fill", () => {
  it("fills placeholders and leaves the rest of the text alone", () => {
    expect(fill("Submitted {submittedDate}", { submittedDate: "1 May 2027" })).toBe("Submitted 1 May 2027");
  });
  it("does not re-read a filled value", () => {
    expect(fill("{businessName}", { businessName: "A {levelLabel} Ltd" })).toBe("A {levelLabel} Ltd");
  });
  it("refuses a placeholder with no value", () => {
    expect(() => fill("{nope}", {})).toThrow("{nope}");
  });
  it("fills page numbers", () => {
    expect(fillPage(content.common.footer.right, 1, 2)).toBe("1 / 2");
  });
});

describe("submittedDate", () => {
  it("writes the date as '14 January 2027'", () => {
    expect(submittedDate("2027-01-14T10:00:00+00:00")).toBe("14 January 2027");
  });
  it("uses UK time (BST)", () => {
    expect(submittedDate("2027-06-30T23:30:00+00:00")).toBe("1 July 2027");
  });
});

describe("buildReport", () => {
  for (const n of [1, 2, 3, 4]) {
    it(`level ${n}: that level's text only`, () => {
      const r = buildReport(input({ C1: n }, n, n), sources);
      const own = content.levels[String(n) as "1"];
      expect(r.position.overall).toBe(n);
      expect(r.position.headline).toBe(`Your business can be said to be ${label(n)}.`);
      expect(r.position.meaning).toBe(own.meaning);
      expect(r.nextSteps.eyebrow).toBe(own.nextSteps.eyebrow);
      expect(r.nextSteps.steps).toEqual(own.nextSteps.steps);
      // No other level's text anywhere in the report.
      const all = strings(r).join("\n");
      for (const m of [1, 2, 3, 4].filter((m) => m !== n)) {
        const other = content.levels[String(m) as "1"];
        for (const s of [other.meaning, other.nextSteps.eyebrow]) expect(all).not.toContain(s);
      }
    });
  }

  it("next-steps title: the common one unless the level sets its own", () => {
    expect(buildReport(input({ C1: 3 }, 3, 3), sources).nextSteps.title).toBe(content.common.nextStepsTitle);
    expect(buildReport(input({ C1: 4 }, 4, 4), sources).nextSteps.title).toBe(content.levels["4"].nextSteps.title);
  });

  it("case study for levels 1 to 3, left out for Gender Strategic", () => {
    for (const n of [1, 2, 3]) {
      const cs = buildReport(input({ C1: n }, n, n), sources).caseStudy!;
      expect(cs.from).toBe(n);
      expect(cs.to).toBe(n + 1);
      expect(cs.intro).toContain(`started as a ${label(n)} company and moved to ${label(n + 1)}.`);
      expect(cs.items.map((i) => i.label)).toEqual([
        content.common.caseStudy.situationLabel,
        content.common.caseStudy.taskLabel,
        content.common.caseStudy.achievedLabel,
      ]);
    }
    expect(buildReport(input({ C1: 4 }, 4, 4), sources).caseStudy).toBeNull();
  });

  it("tie 2, 2, 4, 4, 1: overall Gender Aware, both 4s badged", () => {
    const r = buildReport(input({ C1: 2, C2: 2, C3: 4, C4: 4, C5: 1 }, 2, 4), sources);
    expect(r.position.headline).toContain("Gender Aware");
    expect(r.categories.rows.map((x) => [x.code, x.levelLabel, x.strongestBadge !== null])).toEqual([
      ["C1", "Gender Aware", false],
      ["C2", "Gender Aware", false],
      ["C3", "Gender Strategic", true],
      ["C4", "Gender Strategic", true],
      ["C5", "Gender Negative", false],
    ]);
    expect(r.categories.rows[2].strongestBadge).toBe(content.common.categories.strongestBadge);
  });

  it("all five categories, entered or not, quote the chosen statement word for word; no Not entered label (decision 41)", () => {
    const r = buildReport(input({ C1: 1, C2: 3, C3: 1, C4: 1, C5: 2 }, 1, 3), sources);
    expect(r.categories.rows.map((x) => x.code)).toEqual(["C1", "C2", "C3", "C4", "C5"]);
    const [c1, c2, , c4] = r.categories.rows;
    expect(c1.youChose).toBe(`You chose: "${statement("C1", 1)}"`);
    expect(c2.youChose).toBe(`You chose: "${statement("C2", 3)}"`);
    expect(c4.youChose).toBe(`You chose: "${statement("C4", 1)}"`);
    expect(r.categories.rows.every((x) => typeof x.level === "number" && x.levelLabel && x.youChose)).toBe(true);
    expect(JSON.stringify(r)).not.toContain("Not entered");
    expect(r.categories.rows.filter((x) => x.strongestBadge).map((x) => x.code)).toEqual(["C2"]);
  });

  it("a missing position is an error, never a guess", () => {
    const bad = input({}, 2, 2);
    delete bad.spectrum.positions.C3;
    expect(() => buildReport(bad, sources)).toThrow("C3");
  });

  it('says "Reviewers are now scoring your application" (report-content.json 0.2)', () => {
    const r = buildReport(input({}, 3, 3), sources);
    expect(r.about.bullets).toContain("Reviewers are now scoring your application. This report does not include those scores, and it does not decide whether you are listed.");
    expect(JSON.stringify(r)).not.toContain("scoring your stories");
  });

  it("fills business name, date, programme name, list date and contact; [TBC] stays as-is", () => {
    const r = buildReport(input({ C1: 3 }, 3, 3), sources);
    expect(r.title).toBe("Test Business Ltd");
    expect(r.header).toEqual({ page1: content.common.pageHeaderRight.page1, otherPages: "Test Business Ltd" });
    expect(r.submittedLine).toBe("Submitted 14 January 2027");
    expect(r.footer.left).toBe(`${form.config.programmeName} · Gender Spectrum report`);
    expect(r.about.bullets[2]).toContain("announced on 8 March 2027.");
    expect(r.about.bullets[3]).toBe(`Questions: ${form.config.contactEmail}`);
    expect(r.caseStudy!.company).toBe(content.levels["3"].caseStudy!.company);
    // Only the footer's page numbers are left to fill.
    expect(strings(r).filter((s) => /\{\w+\}/.test(s))).toEqual([content.common.footer.right]);
  });

  it("an unset list date is shown as [TBC]", () => {
    const r = buildReport(input({ C1: 3 }, 3, 3), { ...sources, listAnnouncementDate: null });
    expect(r.about.bullets[2]).toContain("announced on [TBC].");
  });

  it("the config has the List announced date", () => {
    expect(keyDate("List announced")).toBe("2027-03-08");
  });

  it("all four level labels, for the bars", () => {
    expect(buildReport(input({ C1: 1 }, 1, 1), sources).levels.map((l) => l.label)).toEqual(
      form.spectrum.levels.map((l) => l.label),
    );
  });
});
