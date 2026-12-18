"use client";

/**
 * Step 11, Review and submit (PRD 5.3, 5.8; screen 05): header counts, the
 * single-line alert after a failed submit, then one card per section (Part
 * A, B, C1 to C5, D, E, Declarations) with its status pill, a short summary
 * of the answers and Edit. Statuses come from the server (data.ts), which
 * checks the saved answers with the same rules as the submit function.
 * The summaries are shared with the confirmation page (_answers).
 */
import Link from "next/link";
import { shell } from "@/content/shell";
import { reviewCounts, type ReviewStatus } from "@/lib/progress";
import { locationPath, STEPS, type StepDef, type SubKey } from "@/lib/steps";
import {
  CategorySummary,
  DeclarationsSummary,
  PartASummary,
  PartBSummary,
  PartDSummary,
  PartESummary,
  SectionCard,
} from "../../_answers/Summaries";
import { useShell } from "../_shell/ShellProvider";

export function ReviewStep() {
  const { review, submitState, notEntered } = useShell();
  const counts = reviewCounts(review, notEntered);
  const r = shell.review;
  return (
    <div className="mt-6">
      <p className="flex flex-col gap-1 text-ink shell:flex-row shell:gap-8">
        <span id="categories-entered">
          <strong className="font-semibold text-blue">{counts.categoriesEntered}</strong>
          {r.categoriesEntered(counts.categoriesTotal)}
        </span>
        <span id="sections-ready">
          <strong className="font-semibold text-blue">{counts.sectionsReady}</strong>
          {r.sectionsReady(counts.sectionsTotal)}
        </span>
      </p>

      {/* Always in the page, so screen readers announce it when it fills. */}
      <div role="alert" id="submit-alert" className="empty:hidden">
        {(submitState === "failed" || submitState === "error") && (
          <p tabIndex={-1} className="mt-6 rounded-lg border border-error bg-page px-5 py-3 text-error">
            {submitState === "failed" ? r.failed : r.submitError}
          </p>
        )}
      </div>

      <div className="mt-6 flex flex-col gap-4">
        {STEPS.filter((s) => s.n in review).map((s) => (
          <Card key={s.n} step={s} status={review[s.n]} />
        ))}
      </div>
    </div>
  );
}

function Card({ step, status }: { step: StepDef; status: ReviewStatus }) {
  const { leaveTo, untouched } = useShell();
  const isUntouched = untouched.includes(step.n) && status !== "not_entered";
  // A category not entered shows its Where you stand answer (decision 40).
  const showSummary = !isUntouched && (status === "complete" || status === "needs_attention" || status === "not_entered");
  return (
    <SectionCard
      step={step}
      status={status}
      action={(titleId) => (
        <Link
          href={locationPath({ step: step.n, sub: null })}
          onClick={() => leaveTo(step.n)}
          aria-describedby={titleId}
          className="inline-flex min-h-11 items-center justify-center rounded-lg border border-off-white bg-page px-5 font-medium text-blue hover:border-input-border max-shell:basis-full max-shell:self-start shell:ml-auto"
        >
          {shell.review.edit}
        </Link>
      )}
    >
      {isUntouched && (
        <p id={`review-${step.n}-untouched`} className="mt-3 text-ink">
          {shell.review.untouched}
        </p>
      )}
      {showSummary && <Summary step={step} />}
    </SectionCard>
  );
}

function Summary({ step }: { step: StepDef }) {
  const { values, evidence, notEntered } = useShell();
  const v = values({ step: step.n, sub: null });
  if (step.category) {
    const at = (key: SubKey) => values({ step: step.n, sub: key });
    const star = at("star");
    return (
      <CategorySummary
        code={step.category}
        standOnly={notEntered.includes(step.n)}
        a={{
          stand: at("stand").where_you_stand,
          applies: at("applies").applies,
          star: { S: star.star_situation, T: star.star_task, A: star.star_action, R: star.star_result },
          evidenceCount: evidence[step.category]?.length ?? 0,
        }}
      />
    );
  }
  if (step.key === "A") return <PartASummary v={v} />;
  if (step.key === "B") return <PartBSummary v={v} />;
  if (step.key === "D") return <PartDSummary v={v} />;
  if (step.key === "E") return <PartESummary v={v} />;
  if (step.key === "declarations") return <DeclarationsSummary v={v} />;
  return null;
}
