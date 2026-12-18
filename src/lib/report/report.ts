/**
 * The Gender Spectrum report (PRD 4.4), filled in on the server and sent in
 * the submit response. Every word comes from docs/report-content.json (and
 * the statements, category titles and level labels from
 * docs/form-content.json), following that file's rules:
 *
 *   - {placeholders} filled; [TBC] text passed through as-is
 *   - level text chosen by the stored overall position, and only that
 *     level's text is included
 *   - the next-steps title: the level's own title when set, else the common one
 *   - one row for each of the five categories, entered or not, quoting the
 *     statement chosen (decision 41: no "Not entered" label)
 *   - "Your strongest category" on every category at the stored highest
 *     position, entered or not
 *   - the case study left out when the level has none
 *
 * Positions are the stored result (submit_application); nothing here
 * recalculates the spectrum.
 *
 * Pure: the JSON is passed in, so tests can run it. The app calls it through
 * ./server.ts, which is server-only: the browser never receives this file's
 * sources, only the filled report of one applicant.
 */

export type ReportLevel = { value: number; label: string };

export type ReportRow = {
  code: string;
  title: string;
  level: number;
  levelLabel: string;
  /** "You chose: "…"". */
  youChose: string;
  /** The badge text on the strongest categories, else null. */
  strongestBadge: string | null;
};

export type Report = {
  /** Page header, right-hand side: page 1, then every other page. */
  header: { page1: string; otherPages: string };
  eyebrow: string;
  title: string;
  submittedLine: string;
  /** All four levels, for the spectrum bars (the labels appear only after submit). */
  levels: ReportLevel[];
  position: { eyebrow: string; headline: string; youAreHere: string; meaning: string; overall: number };
  categories: { title: string; intro: string; rows: ReportRow[] };
  nextSteps: { eyebrow: string; title: string; steps: string[] };
  caseStudy: {
    eyebrow: string;
    company: string;
    intro: string;
    beforeLabel: string;
    afterLabel: string;
    from: number;
    to: number;
    items: { label: string; text: string }[];
  } | null;
  about: { title: string; bullets: string[] };
  /** right still holds {page} and {pages}: fillPage() fills them per page. */
  footer: { left: string; right: string };
};

/** What the report is built from: the applicant's own stored result. */
export type ReportInput = {
  businessName: string;
  /** ISO timestamp from the database. */
  submittedAt: string;
  spectrum: { overall: number; highest: number; positions: Record<string, number> };
};

type LevelText = {
  meaning: string;
  nextSteps: { eyebrow: string; title: string | null; steps: string[] };
  caseStudy: {
    company: string;
    fromLevel: number;
    toLevel: number;
    situation: string;
    task: string;
    achieved: string;
  } | null;
};

export type ReportContent = {
  common: {
    pageHeaderRight: { page1: string; otherPages: string };
    eyebrow: string;
    title: string;
    submittedLine: string;
    position: { eyebrow: string; headline: string; youAreHere: string };
    categories: { title: string; intro: string; youChose: string; strongestBadge: string };
    nextStepsTitle: string;
    caseStudy: {
      eyebrow: string;
      intro: string;
      beforeLabel: string;
      afterLabel: string;
      situationLabel: string;
      taskLabel: string;
      achievedLabel: string;
    };
    about: { title: string; bullets: string[] };
    footer: { left: string; right: string };
  };
  levels: Record<string, LevelText>;
};

type Option = { value: unknown; label: string };
export type FormContent = {
  config: { programmeName: string; contactEmail: string; keyDates: { date: string; label: string }[] };
  spectrum: { levels: ReportLevel[] };
  categories: { code: string; title: string; subSteps: { key: string; fields: { options?: Option[] }[] }[] }[];
};

/** Filled in per page by the PDF and the screen: {page} and {pages}. */
const PAGE_KEYS = ["page", "pages"] as const;

/** Replace {name} with vars[name]. A placeholder with no value is an error: never guess. */
export function fill(template: string, vars: Record<string, string>, keep: readonly string[] = []): string {
  return template.replace(/\{(\w+)\}/g, (whole, name: string) => {
    if (name in vars) return vars[name];
    if (keep.includes(name)) return whole;
    throw new Error(`report-content.json: no value for {${name}}`);
  });
}

/** The footer's "{page} / {pages}". */
export function fillPage(template: string, page: number, pages: number): string {
  return fill(template, { page: String(page), pages: String(pages) });
}

/** "2026-12-15T09:23:09+00:00" → "15 December 2026", in UK time. */
export function submittedDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) throw new Error("submittedAt is not a date");
  return new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "Europe/London" }).format(d);
}

export function buildReport(
  input: ReportInput,
  sources: { form: FormContent; content: ReportContent; listAnnouncementDate: string | null },
): Report {
  const { form, content } = sources;
  const c = content.common;
  const { overall, highest, positions } = input.spectrum;

  const levelLabel = (n: number): string => {
    const l = form.spectrum.levels.find((x) => x.value === n);
    if (!l) throw new Error(`No spectrum level ${n}`);
    return l.label;
  };
  const level = content.levels[String(overall)];
  if (!level) throw new Error(`report-content.json has no text for level ${overall}`);

  const vars: Record<string, string> = {
    businessName: input.businessName,
    submittedDate: submittedDate(input.submittedAt),
    levelLabel: levelLabel(overall),
    programmeName: form.config.programmeName,
    // Unset dates are shown as [TBC], never invented (CLAUDE.md).
    listAnnouncementDate: sources.listAnnouncementDate ?? "[TBC]",
    contactEmail: form.config.contactEmail,
  };
  const f = (t: string, extra: Record<string, string> = {}) => fill(t, { ...vars, ...extra });

  // Every category has a stored position: submit requires Where you stand in all five (decision 40).
  const rows: ReportRow[] = form.categories.map((cat) => {
    const pos = positions[cat.code];
    if (typeof pos !== "number") throw new Error(`No stored position for ${cat.code}`);
    const options = cat.subSteps.find((s) => s.key === "stand")?.fields[0]?.options ?? [];
    const statement = options.find((o) => o.value === pos)?.label;
    if (!statement) throw new Error(`${cat.code} has no statement ${pos}`);
    return {
      code: cat.code,
      title: cat.title,
      level: pos,
      levelLabel: levelLabel(pos),
      youChose: f(c.categories.youChose, { statement }),
      strongestBadge: pos === highest ? c.categories.strongestBadge : null,
    };
  });

  const cs = level.caseStudy;
  return {
    header: { page1: f(c.pageHeaderRight.page1), otherPages: f(c.pageHeaderRight.otherPages) },
    eyebrow: f(c.eyebrow),
    title: f(c.title),
    submittedLine: f(c.submittedLine),
    levels: form.spectrum.levels.map(({ value, label }) => ({ value, label })),
    position: {
      eyebrow: f(c.position.eyebrow),
      headline: f(c.position.headline),
      youAreHere: f(c.position.youAreHere),
      meaning: f(level.meaning),
      overall,
    },
    categories: { title: f(c.categories.title), intro: f(c.categories.intro), rows },
    nextSteps: {
      eyebrow: f(level.nextSteps.eyebrow),
      title: f(level.nextSteps.title ?? c.nextStepsTitle),
      steps: level.nextSteps.steps.map((s) => f(s)),
    },
    caseStudy: cs
      ? (() => {
          const extra = { company: cs.company, fromLevel: levelLabel(cs.fromLevel), toLevel: levelLabel(cs.toLevel) };
          return {
            eyebrow: f(c.caseStudy.eyebrow),
            company: cs.company,
            intro: f(c.caseStudy.intro, extra),
            beforeLabel: f(c.caseStudy.beforeLabel),
            afterLabel: f(c.caseStudy.afterLabel),
            from: cs.fromLevel,
            to: cs.toLevel,
            items: [
              { label: f(c.caseStudy.situationLabel), text: f(cs.situation, extra) },
              { label: f(c.caseStudy.taskLabel), text: f(cs.task, extra) },
              { label: f(c.caseStudy.achievedLabel), text: f(cs.achieved, extra) },
            ],
          };
        })()
      : null,
    about: { title: f(c.about.title), bullets: c.about.bullets.map((b) => f(b)) },
    footer: { left: f(c.footer.left), right: fill(c.footer.right, vars, PAGE_KEYS) },
  };
}
