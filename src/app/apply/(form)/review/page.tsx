import type { Metadata } from "next";
import { stepPageTitle } from "@/content/shell";
import { REVIEW_STEP } from "@/lib/steps";
import { StepView } from "../_shell/StepView";

/**
 * Not validated for instant navigation (development only). The form layout
 * sends a browser whose draft is gone (48-hour clean-up, or submitted) to the
 * landing page, so this segment is sometimes not rendered and Next.js reports
 * "Could not validate `instant`". The guard cannot move into the page: every
 * step needs the draft the layout loads. Moving between steps stays instant:
 * the layout stays mounted and the page renders inside Suspense.
 */
export const instant = false;

/** Step 11, Review and submit (PRD 5.8): the section cards and Submit application. */
export const metadata: Metadata = { title: stepPageTitle(REVIEW_STEP, null) };

export default function ReviewPage() {
  return <StepView step={REVIEW_STEP} sub={null} />;
}
