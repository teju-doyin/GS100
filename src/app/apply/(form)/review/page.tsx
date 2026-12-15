import { REVIEW_STEP } from "@/lib/steps";
import { StepView } from "../_shell/StepView";

/** Step 11, Review and submit (PRD 5.8): the section cards and Submit application. */
export default function ReviewPage() {
  return <StepView step={REVIEW_STEP} sub={null} />;
}
