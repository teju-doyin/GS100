import { Suspense } from "react";
import { notFound } from "next/navigation";
import { LAST_FORM_STEP, parseStep } from "@/lib/steps";
import { StepView } from "../../_shell/StepView";

/** Steps 1 to 10. A category without a sub-step shows its first sub-step (or its "not entering" panel). */
export function generateStaticParams() {
  return Array.from({ length: LAST_FORM_STEP }, (_, i) => ({ step: String(i + 1) }));
}

type Params = Promise<{ step: string }>;

export default function StepPage({ params }: { params: Params }) {
  // params inside Suspense so moving between steps stays instant.
  return (
    <Suspense fallback={null}>
      <Step params={params} />
    </Suspense>
  );
}

async function Step({ params }: { params: Params }) {
  const step = parseStep((await params).step);
  if (step === null) notFound();
  return <StepView step={step} sub={null} />;
}
