/**
 * Landing page copy (/apply).
 *
 * Source: design screen 01 "Landing page (no side panel)", approved as copy by
 * the project lead on 13 Dec 2026. To be added to the PRD (section 4.1).
 * Do not reword here without updating the PRD first.
 *
 * Dates and counts come from config (docs/form-content.json), never from the
 * screenshot: its dates are no longer the working dates (PRD 12). A date that
 * is not set is null: its row is left out, or its sentence shown without it
 * (decision 58). Applicants never see [TBC] text.
 */
import { config, formatDate } from "@/lib/config";
import form from "../../docs/form-content.json";

/**
 * [OPEN] PRD open question 7: whether to disclose how applications are
 * assessed. The "What decides a place" section, its nav item and the hero
 * link are built but hidden until this is decided.
 */
export const SHOW_ASSESSMENT = false;

/** Start application destination: /apply/start creates the session and opens the draft (PRD 5.7). */
export const START_HREF = "/apply/start";

const listDateIso = config.keyDates.find((d) => d.label.startsWith("List announced"))?.date;
const listDate = listDateIso ? formatDate(listDateIso) : null;
const closingDate = config.closingDate ? formatDate(config.closingDate) : null;
const summitDate: string | null = null; // PRD 12: Summit date not set yet

/** " on 8 March 2027", or nothing while the date is not set. */
const on = (date: string | null) => (date ? ` on ${date}` : "");

const n = config.listSize;
const categories = config.maxCategoriesEntered;

export const landing = {
  programmeName: config.programmeName,
  /** null while no closing date is set: the days-left and "close" lines stay hidden (PRD 4.1). */
  closingDate,

  topBar: {
    closes: closingDate ? `Applications close ${closingDate}` : null,
    free: "Free to enter",
    start: "Start application",
  },

  nav: [
    { href: "#who-can-apply", label: "Who can apply" },
    { href: "#categories", label: "Categories" },
    { href: "#how-it-works", label: "How it works" },
    { href: "#how-its-judged", label: "How it's judged", assessment: true },
    { href: "#champions", label: "Champions" },
  ],

  startButton: "Start application",

  hero: {
    eyebrow: `${config.programmeName} · Applications open`,
    title: `${n} UK businesses that act for women.`,
    body:
      "A recognition list for UK businesses that have taken deliberate action for women, in ownership, " +
      "leadership, employment, products and supply chains. Free to enter, and every applicant receives a feedback report.",
    judgedLink: "How applications are judged",
  },

  datesCard: {
    /** Shown instead of "Applications close in" while there is no closing date (PRD 4.1 "Key dates"). */
    title: "Key dates",
    closesLine: closingDate ? `Applications close on ${closingDate}.` : null,
    /** Only the dates that are set (decision 58). */
    rows: [
      { label: "List announced", value: listDate },
      { label: "Summit, London", value: summitDate },
    ].filter((r): r is { label: string; value: string } => r.value !== null),
  },

  stats: [
    { value: String(n), label: "UK businesses recognised on one list" },
    { value: String(categories), label: "categories. Enter one, or all five" },
    { value: "£0", label: "to enter. No business pays to take part or to be listed" },
    { value: "3", label: "Champions named at the Summit in London" },
  ],

  whyApply: {
    title: "Why apply",
    items: [
      {
        title: "Recognised publicly",
        body: "Listed businesses get a public listing and the badge, announced on International Women's Day.",
      },
      {
        title: "Feedback for every applicant",
        body: "Listed or not, you receive a Gender Spectrum report: where your business stands, what it means and how to improve or maintain it.",
      },
      {
        title: "Free, and judged on merit",
        body: "Entry is free. Every business is scored on the same criteria, and nothing can buy a place.",
      },
      {
        title: "A stage in London",
        body: `Listed businesses are invited to the Alitheia Gender Smart Business Summit${on(summitDate)}.`,
      },
    ],
  },

  whoCanApply: {
    title: "Who can apply",
    intro: "Any sector and any ownership. A woman founder is not required. What counts is what your business has done for women.",
    items: [
      { title: "UK-registered", body: "Registered in the UK and trading for 12 months or more." },
      {
        title: "5 to 250 employees",
        body: "Within the Companies Act medium limits: any two of turnover of £54m or less, balance sheet of £27m or less, 250 employees or fewer.",
      },
      { title: "Independent", body: "Not majority-owned by a large group." },
      { title: "Has acted for women", body: "At least one intervention in the last three years, with a result." },
    ],
  },

  categories: {
    title: "Five categories.\nEnter one, or all five.",
    intro: "Each category is scored on its own. Enter the ones where your business has a story to tell.",
    /** Codes and titles from form-content.json; short descriptions from the design. */
    items: form.categories.map((c) => ({
      code: c.code,
      title: c.title,
      body: {
        C1: "Who owns and who founded your business, and what you have done to protect or widen women’s ownership.",
        C2: "Women in senior management and on your board.",
        C3: "Women in your workforce, and the quality of their employment beyond what the law requires.",
        C4: "Whether what you make or sell improves the well-being of women and girls or advances gender equity.",
        C5: "Women in your supply and value chain: the suppliers, distributors and contractors you work with.",
      }[c.code]!,
    })),
  },

  howItWorks: {
    title: "How it works",
    steps: [
      {
        title: "Apply",
        // "Open {dates}." is added once the dates are set (decision 58).
        body: "One online form: figures, what applies to you, where you stand, your story and evidence.",
      },
      { title: "Scored", body: "Two reviewers score each category you enter. A second level checks the scores and the evidence." },
      {
        title: "Placed on the spectrum",
        body: "Every applicant is placed on the gender spectrum and receives a feedback report.",
      },
      {
        title: `The ${n} announced`,
        body: listDate
          ? `The list is published on ${listDate}, International Women's Day.`
          : "The list is published on International Women's Day.",
      },
      {
        title: "Champions named",
        body: `A judge ranks the strongest businesses into a top three, revealed at the Summit${on(summitDate)}.`,
        highlight: true,
      },
    ],
  },

  assessment: {
    title: "What decides a place",
    intro:
      "Your story in each category is scored on four criteria, from 0 to 4 each, so every category is scored out of 16. " +
      "Your overall score uses your strongest three categories.",
    criteria: [
      { letter: "S", step: "Situation", title: "Constraints", body: "How significant was the barrier?" },
      { letter: "T", step: "Task", title: "Intentionality", body: "Was the goal specific, deliberate and owned?" },
      { letter: "A", step: "Action", title: "Innovation", body: "How well was the action designed?" },
      { letter: "R", step: "Result", title: "Outcomes", body: "What changed, and is it evidenced?" },
    ],
    spectrumTitle: "The gender spectrum",
    spectrumIntro: "Every applicant is placed at one of four positions. Your feedback report explains yours and how to improve or maintain it.",
    /** Labels and descriptions from form-content.json spectrum.levels. */
    levels: form.spectrum.levels.map((l) => ({ value: l.value, label: l.label, description: l.description })),
  },

  champions: {
    eyebrow: `After the ${n} are selected`,
    title: "Three Champions",
    body:
      "A judge reviews the five highest-scoring businesses in each category and ranks them into a top three. " +
      "They are named Alitheia UK Gender Smart Champions at the Summit in London.",
    stats: [
      { value: String(n), label: "businesses on the list" },
      { value: String(categories * 5), label: "top five in each category go to the judge" },
      { value: "3", label: summitDate ? `Champions, revealed on ${summitDate}` : "Champions" },
    ],
  },

  closing: {
    /** Tagline, PRD 1.1. */
    title: "Gender Smart is\nSmart Business.",
    button: "Start your application",
  },

  /**
   * Overview card (PRD 4.1, wording from the PRD), beside the stats under the
   * hero (placement agreed with the project lead, 15 Dec 2026). The days-left
   * counter and the Closes line are hidden while no closing date is set.
   */
  overview: {
    title: "Overview",
    closingDateIso: config.closingDate,
    closes: closingDate ? `Closes ${closingDate}` : null,
    /** "1 day left", "50 days left" (design screen 01 top bar). */
    daysLeft: { one: "day left", other: "days left" },
    rows: [
      { label: "Organiser", value: "Alitheia Capital" },
      { label: "Location", value: "United Kingdom" },
      { label: "Business size", value: "5 to 250 employees" },
      { label: "Categories", value: "Five. Enter one to five" },
      { label: "Entry", value: "Free" },
    ],
  },

  /** PRD 9.5.8 organiser reference. Exact footer wording to be agreed with comms. */
  footer: { organiser: "Organiser: Alitheia Capital" },

  meta: {
    /** PRD 9.5.4: title and description copy to be written; programme name and approved hero copy used meanwhile. */
    title: config.programmeName,
    description:
      "A recognition list for UK businesses that have taken deliberate action for women, in ownership, " +
      "leadership, employment, products and supply chains. Free to enter.",
  },
} as const;
