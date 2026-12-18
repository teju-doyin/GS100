/**
 * Application shell copy (PRD 4.2, 5.1, 5.7, 8).
 *
 * Sources, in order:
 *   - step names, parts, titles, intros: docs/form-content.json (via steps.ts)
 *   - group headings, footer labels, "All steps", "Need help?": the PRD
 *   - sub-labels and eyebrows: design screens 02, 03, mobile review,
 *     approved as copy by the project lead on 13 Dec 2026. To be added to
 *     the PRD (section 4.2). Do not reword here without updating the PRD.
 *   - notices, loading states and messages: form-content.json uiText
 *     (decision 56) and errorMessages (decision 50)
 * Applicants never see [TBC] text (decision 58): a fact that is not set yet
 * is null here, and its line is left out or its sentence shown without it.
 */
import form from "@/content/form-public.json";
import { config, isTbc } from "@/lib/config";

const ui = form.uiText;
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

  /** "Need help? {email}": left out while the contact email is not set (decision 58). */
  help: { label: "Need help?", email: isTbc(config.contactEmail) ? null : config.contactEmail },

  footer: {
    saveLater: "Save and continue later",
    back: "Back",
    next: "Next",
    submit: "Submit application",
  },

  mobile: { allSteps: "All steps", close: "Close" },

  /** After Save and continue later (decision 53): paragraphs, and { heading } for "Please note". */
  saved: {
    title: ui.saving.saveLaterTitle,
    body: ui.saving.saveLaterBody as readonly (string | { heading: string })[],
    close: ui.saving.close,
  },

  notSaved: ui.saving.notSaved,

  /** The draft no longer exists (48-hour clean-up). */
  expired: {
    message: ui.expired.message,
    startNew: ui.expired.button,
  },

  /** Below the card (PRD 4.2): empty for now (decision 49), and then not shown. */
  tagline: ui.tagline,

  placeholder: "[Placeholder: step content not built yet]",

  /** At the top of each step with a required question (decision 52). */
  requiredNote: form.config.requiredMarker.note,

  /**
   * Categories (PRD 5.2, 6.3). "Are you entering this category?", its
   * helper, the Yes and No labels and the not-entered note come from each
   * category's "entry" in the JSON (form-content.json 0.4).
   */
  category: {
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
    failed: form.errorMessages.submit_failed, // PRD 5.3
    submitError: ui.submit.error,
    submitting: ui.submit.submitting,
    /** On a category card the applicant never opened (it counts as entered). */
    untouched: ui.review.untouchedCategory,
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
   * Application submitted (PRD 4.3; design screen 06; decision 57). The
   * title, the section order, "What happens next" and the closing line: the
   * PRD. The thank-you line and the step wording: screen 06, without its
   * email sentence and reference line (no email, no reference: PRD 4.3,
   * decision 28). Notices: uiText. Dates come from config; a date that is
   * not set is null, and its sentence is shown without it (decision 58).
   * The report's own text comes from the server (docs/report-content.json).
   */
  submitted: {
    title: "Application submitted",
    thankYou: (business: string, programme: string) =>
      ["Thank you. We have received the application from ", business, ` for the ${programme}.`] as const,
    downloadPdf: "Download PDF",
    preparingPdf: ui.confirmation.preparingPdf,
    pdfFailed: ui.confirmation.pdfError,
    pdfFileName: "gender-spectrum-report.pdf",
    downloadNow: ui.confirmation.downloadNotice,
    reportMissing: ui.confirmation.reportError,
    /** A reopened or reloaded confirmation page (decision 66). */
    reopened: ui.confirmation.reopened,
    nextTitle: "What happens next",
    next: (dates: { closing: string | null; listed: string | null; summit: string | null }) => [
      { title: `Calls close${on(dates.closing)}`, body: "Assessment begins once the call closes." },
      {
        title: "Two reviewers score each category you entered",
        body: "A second level of reviewers then vets the scores and checks your evidence.",
      },
      { title: `The list is announced${on(dates.listed)}`, body: "International Women’s Day." },
      { title: `Champions are named at the Alitheia Gender Smart Business Summit${on(dates.summit)}`, body: null },
    ],
    notCommitment: "Being listed is not a commitment by Alitheia to invest.",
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
    failed: "Something went wrong. Please try again.",
  },
} as const;

/** " on 8 March 2027", or nothing while the date is not set (decision 58). */
function on(date: string | null): string {
  return date ? ` on ${date}` : "";
}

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
