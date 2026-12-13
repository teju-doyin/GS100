import form from "../../../../../docs/form-content.json";
import { stepHeader, subStepTitles } from "@/content/shell";
import { stepDef, SUB_KEYS, type SubKey } from "@/lib/steps";
import { SectionForm, type UiField } from "../_steps/SectionForm";
import { CategoryBody } from "./CategoryBody";
import { Placeholder } from "./Placeholder";

/**
 * Main area of one step (PRD 4.2): eyebrow, H1, intro, then the step's
 * content. Steps 1 (Part A) and 2 (Part B) are built from
 * docs/form-content.json; the others are still PLACEHOLDERS and render no
 * fields, so Next passes there (see src/lib/validation/rendered.ts).
 */
export function StepView({ step, sub }: { step: number; sub: SubKey | null }) {
  const def = stepDef(step);
  const { eyebrow, title, intro } = stepHeader(def);

  return (
    <>
      <p className="text-xs font-semibold tracking-[0.2em] text-ink uppercase">{eyebrow}</p>
      <h1 tabIndex={-1} className="mt-3 text-3xl font-semibold text-blue outline-none">
        {title}
      </h1>
      {intro && <p className="mt-4 max-w-[70ch] text-ink">{intro}</p>}

      {def.category ? (
        <CategoryBody step={step} sub={sub ?? SUB_KEYS[0]} titles={subStepTitles(def.category)} />
      ) : def.key === "A" ? (
        <SectionForm fields={form.partA.fields as UiField[]} layout="pairs" />
      ) : def.key === "B" ? (
        <SectionForm fields={form.partB.fields as UiField[]} layout="single" />
      ) : (
        <Placeholder />
      )}
    </>
  );
}
