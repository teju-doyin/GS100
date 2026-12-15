/**
 * Application shell copy (PRD 4.2, 5.1, 5.7, 8).
 *
 * Sources, in order:
 *   - step names, parts, titles, intros: docs/form-content.json (via steps.ts)
 *   - group headings, footer labels, "All steps", "Need help?": the PRD
 *   - sub-labels and eyebrows: design screens 02, 03, mobile review,
 *     approved as copy by the project lead on 13 Dec 2026. To be added to
 *     the PRD (section 4.2). Do not reword here without updating the PRD.
 * Anything not yet written is [TBC] and shown as-is.
 */
import form from "@/content/form-public.json";
import { config } from "@/lib/config";
import { stepDef, TOTAL_STEPS, type StepDef, type StepGroup, type SubKey } from "@/lib/steps";

export const shell = {
  groups: {
    about: "About your business",
    categories: "Categories · enter one to five",
    finish: "Finish",
  } satisfies Record<StepGroup, string>,

  /** "Step 4 of 11 · Leadership" */
  stepCounter: (n: number, total: number, label: string) => `Step ${n} of ${total} · ${label}`,
  /** "40% complete" */
  percent: (p: number) => `${p}% complete`,
  /** Category sub-steps: "Step 4 of 5" */
  subStepCounter: (n: number, total: number) => `Step ${n} of ${total}`,

  status: {
    complete: "Complete",
    needs_attention: "Needs attention",
    not_entered: "Not entered",
    current: "Current step",
  },

  help: { label: "Need help?", email: config.contactEmail },

  footer: {
    saveLater: "Save and continue later",
    back: "Back",
    next: "Next",
    submit: "Submit application",
  },

  mobile: { allSteps: "All steps", close: "Close" },

  saved: {
    /** PRD 10.4 toast wording. */
    title: "Progress saved",
    /** [TBC: wording] PRD 5.7 and open question 24. */
    comeBack: "[TBC: “Save and continue later” come-back message]",
    close: "Close",
  },

  /** [TBC: wording] PRD 5.1 and open question 24. */
  notSaved: "[TBC: “Not saved yet” notice]",

  /** The draft no longer exists (48-hour clean-up). Message [TBC: wording]. */
  expired: {
    message: "[TBC: Your draft has expired]",
    startNew: "Start a new application",
  },

  /** Below the card (PRD 4.2). [TBC: wording] */
  tagline: "[TBC: tagline]",

  placeholder: "[Placeholder: step content not built yet]",

  /** Categories (PRD 5.2, 6.3). The question and its helper come from each category's "entry" in the JSON. */
  category: {
    entry: { yes: "Yes, enter it", no: "No, skip it" }, // PRD 5.2
    notEntering: "You are not entering this category", // PRD 5.2
    starExample: "See an example STAR story", // PRD 6.3
    optionalRow: "(optional)", // PRD 6.3: optional facts rows are marked "(optional)"
  },

  /**
   * Review and submit (PRD 5.3, 5.8). Header counts and the alert: the PRD.
   * Summary labels and formats for Part A, B and the categories: design
   * screen 05, approved as copy by the project lead on 15 Dec 2026, to be
   * added to the PRD. Part D, E and the declarations show JSON text only.
   */
  review: {
    categoriesEntered: (total: number) => ` of ${total} categories entered`,
    sectionsReady: (total: number) => ` of ${total} sections ready`,
    edit: "Edit",
    failed: "Some sections need attention. Edit the sections marked in red, then submit again.", // PRD 5.3
    submitError: "[TBC: Your application could not be submitted. Please try again.]",
    submitting: "[TBC: Submitting…]",
    /** On a category card the applicant never opened (it counts as entered). */
    untouched: "[TBC: Choose whether to enter this category]",
    summary: {
      businessName: "Business name",
      sector: "Sector",
      employees: "Employees now (FTE)",
      mainContact: "Main contact",
      risks: "B1. Risk areas",
      complaint: "B3. Complaint or claim in last three years",
      whereYouStand: "Where you stand",
      statement: (n: number, text: string) => `Statement ${n}: ${text}`,
      whatApplies: "What applies",
      story: "Your story (words)",
      evidence: "Evidence",
      items: (n: number) => `${n} ${n === 1 ? "item" : "items"}`,
    },
  },

  /**
   * Application submitted (PRD 4.3; design screen 06). The title, the
   * section order, "What happens next" and the closing line: the PRD. The
   * thank-you line, "Categories entered" and the step wording: screen 06,
   * without its email sentence and reference line (no email, no reference:
   * PRD 4.3, decision 28). Dates come from config; unset dates are [TBC].
   * The report's own text comes from the server (docs/report-content.json).
   */
  submitted: {
    title: "Application submitted",
    thankYou: (business: string, programme: string) =>
      ["Thank you. We have received the application from ", business, ` for the ${programme}.`] as const,
    categoriesEntered: "Categories entered",
    answersTitle: "[TBC: Your answers]",
    downloadPdf: "Download PDF",
    preparingPdf: "[TBC: Preparing PDF…]",
    pdfFailed: "[TBC: The PDF could not be created. Please try again.]",
    pdfFileName: "gender-spectrum-report.pdf",
    downloadNow: "[TBC: This page cannot be reopened. Download your report now.]",
    reportMissing: "[TBC: Your report could not be shown.]",
    nextTitle: "What happens next",
    next: (dates: { closing: string; listed: string; summit: string }) => [
      { title: `Calls close on ${dates.closing}`, body: "Assessment begins once the call closes." },
      {
        title: "Two reviewers score each category you entered",
        body: "A second level of reviewers then vets the scores and checks your evidence.",
      },
      { title: `The list is announced on ${dates.listed}`, body: "International Women’s Day." },
      { title: `Champions are named at the Alitheia Gender Smart Business Summit on ${dates.summit}`, body: null },
    ],
    notCommitment: "Being listed is not a commitment by Alitheia to invest.",
    gone: "[TBC: This page cannot be reopened.]",
  },

  /** Under an answered optional single choice (Part E): un-answers it. [TBC: wording] */
  clearAnswer: "[TBC: Clear answer]",

  /** Declarations (PRD 6.11). Statements and group labels come from the JSON. */
  declarations: {
    decl5Links: "[TBC: links to these three documents]", // PRD 6.11, open question 8
  },

  /**
   * Evidence (PRD 5.6, screen 04). Approved by the project lead on
   * 13 Dec 2026, to be added to the PRD: the screen 04 labels (upload area
   * with the hint changed to PDF only, link field, item list), the existing
   * messages of evidence-actions.ts plus "Uploading…", and the helper text
   * (closes open question 23).
   */
  evidence: {
    helper:
      "Evidence can be an email, policy, minutes, newsletter, news article, programme record, photo or link. Save files as PDF before you upload, and remove personal data.",
    chooseFiles: "Choose files to upload",
    uploadHint: (maxItems: number, maxMb: number) => `Up to ${maxItems} items, ${maxMb} MB in total. PDF only.`,
    linkLabel: "Or add a link",
    linkPlaceholder: "https://",
    addLink: "Add link",
    attached: (n: number) => `${n} ${n === 1 ? "item" : "items"} attached`,
    remove: "Remove",
    fileDetails: (size: string) => `PDF · ${size}`,
    uploading: "Uploading…",
    // Gauge, PRD 5.6: "{x.x} MB of 10 MB used", "{n} of 3 items", "{remaining} MB left. …"
    used: (usedMb: string, maxMb: number) => ({ amount: `${usedMb} MB`, rest: ` of ${maxMb} MB used` }),
    items: (n: number, max: number) => `${n} of ${max} items`,
    left: (leftMb: string, maxMb: number) => `${leftMb} MB left. Links count as items but not towards the ${maxMb} MB.`,
    maxReached: (max: number) => `You have attached the maximum of ${max} items. Remove one to add another.`, // PRD 5.6
    notPdf: "Only PDF files are accepted.",
    tooBig: (name: string, maxMb: number) => `${name} would take this category over the ${maxMb} MB limit.`,
    linkRule: "Links must start with http:// or https://.", // PRD 5.6
    failed: "Something went wrong. Please try again.",
  },
} as const;

/** Second line under each step in the side panel (screens 02, 03). */
export function stepSubLabel(step: StepDef): string {
  if (step.key === "declarations") return "Required to submit";
  if (step.key === "review") return "Final check";
  return step.optional ? `${step.part} · optional` : step.part;
}

type Header = { eyebrow: string; title: string; intro: string | null };

const partIntro = (p: object): string | null =>
  "intro" in p && typeof p.intro === "string" ? p.intro : null;

/** Eyebrow, H1 and intro for the main area (PRD 4.2). */
export function stepHeader(step: StepDef): Header {
  if (step.category) {
    const i = form.categories.findIndex((c) => c.code === step.category);
    const c = form.categories[i];
    return { eyebrow: `Category ${i + 1} of ${form.categories.length} · ${c.code}`, title: c.title, intro: c.intro };
  }
  switch (step.key) {
    case "A":
      return { eyebrow: "Part A · Not scored", title: form.partA.title, intro: partIntro(form.partA) };
    case "B":
      return { eyebrow: step.part, title: form.partB.title, intro: partIntro(form.partB) };
    case "D":
      return { eyebrow: `${step.part} · optional`, title: form.partD.title, intro: partIntro(form.partD) };
    case "E":
      return { eyebrow: `${step.part} · optional`, title: form.partE.title, intro: partIntro(form.partE) };
    case "declarations":
      return { eyebrow: "Required to submit", title: form.declarations.title, intro: null };
    case "review":
      return {
        eyebrow: "Final step",
        title: step.label,
        intro: "Check your answers. You cannot change them after you submit.",
      };
    default:
      return { eyebrow: step.part, title: step.label, intro: null };
  }
}

/**
 * The page <title> of a step (WCAG 2.4.2): the side panel's "Step 4 of 11 ·
 * Leadership", plus the sub-step title. The root layout adds the programme name.
 */
export function stepPageTitle(n: number, sub: SubKey | null): string {
  const def = stepDef(n);
  const base = shell.stepCounter(n, TOTAL_STEPS, def.label);
  return sub && def.category ? `${base} · ${subStepTitles(def.category)[sub]}` : base;
}

/** Sub-step titles for a category (form-content.json). */
export function subStepTitles(code: string): Record<string, string> {
  const c = form.categories.find((x) => x.code === code);
  return Object.fromEntries((c?.subSteps ?? []).map((s) => [s.key, s.title]));
}
