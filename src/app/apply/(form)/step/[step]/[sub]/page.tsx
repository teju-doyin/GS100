import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { stepPageTitle } from "@/content/shell";
import { isSubKey, parseStep, stepDef, STEPS, SUB_KEYS } from "@/lib/steps";
import { StepView } from "../../../_shell/StepView";

/**
 * Not validated for instant navigation (development only). The form layout
 * sends a browser whose draft is gone (48-hour clean-up, or submitted) to the
 * landing page, so this segment is sometimes not rendered and Next.js reports
 * "Could not validate `instant`". The guard cannot move into the page: every
 * step needs the draft the layout loads. Moving between steps stays instant:
 * the layout stays mounted and the page renders inside Suspense.
 */
export const instant = false;

/** A category's sub-steps: /apply/step/3/facts ... /apply/step/7/evidence. */
export function generateStaticParams() {
  return STEPS.filter((s) => s.category).flatMap((s) => SUB_KEYS.map((sub) => ({ step: String(s.n), sub })));
}

type Params = Promise<{ step: string; sub: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { step: rawStep, sub } = await params;
  const step = parseStep(rawStep);
  return step === null || !stepDef(step).category || !isSubKey(sub) ? {} : { title: stepPageTitle(step, sub) };
}

export default function SubStepPage({ params }: { params: Params }) {
  // params inside Suspense so moving between sub-steps stays instant.
  return (
    <Suspense fallback={null}>
      <SubStep params={params} />
    </Suspense>
  );
}

async function SubStep({ params }: { params: Params }) {
  const { step: rawStep, sub } = await params;
  const step = parseStep(rawStep);
  if (step === null || !stepDef(step).category || !isSubKey(sub)) notFound();
  return <StepView step={step} sub={sub} />;
}
