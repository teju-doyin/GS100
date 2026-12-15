import form from "@/content/form-public.json";
import { stepHeader } from "@/content/shell";
import { stepDef, SUB_KEYS, type SubKey } from "@/lib/steps";
import { InfoBox } from "@/components/ui/InfoBox";
import { Declarations, type DeclarationGroups } from "../_steps/Declarations";
import { ReviewStep } from "../_steps/ReviewStep";
import { SectionForm, type UiField } from "../_steps/SectionForm";
import type { CategoryUi, StarExample } from "../_steps/category/types";
import { CategoryBody } from "./CategoryBody";
import { Placeholder } from "./Placeholder";

/**
 * Main area of one step (PRD 4.2): eyebrow, H1, intro, then the step's
 * content. Steps 1 to 10 are built from docs/form-content.json; step 11 is
 * Review and submit.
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
        <CategoryBody
          step={step}
          sub={sub ?? SUB_KEYS[0]}
          category={forPage(def.category)}
          example={form.starExample as StarExample}
        />
      ) : def.key === "A" ? (
        <SectionForm fields={form.partA.fields as UiField[]} layout="pairs" />
      ) : def.key === "B" ? (
        <SectionForm fields={form.partB.fields as UiField[]} layout="single" />
      ) : def.key === "D" ? (
        <SectionForm fields={form.partD.fields as UiField[]} layout="single" />
      ) : def.key === "E" ? (
        <>
          <InfoBox id="cpp-info">{form.partE.info}</InfoBox>
          <SectionForm fields={form.partE.fields as UiField[]} layout="single" />
        </>
      ) : def.key === "declarations" ? (
        <Declarations groups={form.declarations as DeclarationGroups} />
      ) : def.key === "review" ? (
        <ReviewStep />
      ) : (
        <Placeholder />
      )}
    </>
  );
}

/**
 * A category's definition for the page. form-public.json already leaves out
 * what the applicant must not see: each "Where you stand" statement's
 * spectrum code (decision 9) and the reviewers' criteria.
 */
function forPage(code: string): CategoryUi {
  const c = form.categories.find((x) => x.code === code);
  if (!c) throw new Error(`Category ${code} not in form-content.json`);
  return { code: c.code, title: c.title, intro: c.intro, entry: c.entry, subSteps: c.subSteps } as unknown as CategoryUi;
}
