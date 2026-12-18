import type { UiField } from "../SectionForm";
import type { SubKey } from "@/lib/steps";

/** A category as docs/form-content.json writes it (only what the page shows). */
export type CategoryUi = {
  code: string;
  title: string;
  intro: string;
  /** "Are you entering this category?" (PRD 5.2; form-content.json 0.4). */
  entry: { id: string; label: string; helper?: string; yesLabel: string; noLabel: string; notEnteredNote: string };
  subSteps: SubStepUi[];
};

export type SubStepUi = {
  key: SubKey;
  title: string;
  helper?: string;
  note?: string;
  /** Your story: "C2.7" and "Use the STAR method. …" */
  code?: string;
  instruction?: string;
  /** Facts and figures: the two columns, "36 months ago" and "Now". */
  columns?: { key: string; label: string }[];
  fields: (UiField & { prompt?: string })[];
};

/** The illustrative STAR story (deck Appendix A1), shown in every category (PRD 6.3). */
export type StarExample = { note: string; S: string; T: string; A: string; R: string };
