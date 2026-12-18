import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { stepPageTitle } from "@/content/shell";
import { LAST_FORM_STEP, parseStep } from "@/lib/steps";
import { StepView } from "../../_shell/StepView";

/**
 * Not validated for instant navigation (development only). The form layout
 * sends a browser whose draft is gone (48-hour clean-up, or submitted) to the
 * landing page, so this segment is sometimes not rendered and Next.js reports
 * "Could not validate `instant`". The guard cannot move into the page: every
 * step needs the draft the layout loads. Moving between steps stays instant:
 * the layout stays mounted and the page renders inside Suspense.
 */
export const instant = false;

/** Steps 1 to 10. A category without a sub-step shows its first sub-step (or, not entered, "Where you stand" only). */
export function generateStaticParams() {
  return Array.from({ length: LAST_FORM_STEP }, (_, i) => ({ step: String(i + 1) }));
}

type Params = Promise<{ step: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const step = parseStep((await params).step);
  return step === null ? {} : { title: stepPageTitle(step, null) };
}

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
