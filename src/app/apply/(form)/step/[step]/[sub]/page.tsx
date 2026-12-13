import { Suspense } from "react";
import { notFound } from "next/navigation";
import { isSubKey, parseStep, stepDef, STEPS, SUB_KEYS } from "@/lib/steps";
import { StepView } from "../../../_shell/StepView";

/** A category's sub-steps: /apply/step/3/facts ... /apply/step/7/evidence. */
export function generateStaticParams() {
  return STEPS.filter((s) => s.category).flatMap((s) => SUB_KEYS.map((sub) => ({ step: String(s.n), sub })));
}

type Params = Promise<{ step: string; sub: string }>;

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
