"use client";

import { useEffect, useRef } from "react";
import { Button } from "@/components/ui/Button";
import { shell } from "@/content/shell";
import { REVIEW_STEP } from "@/lib/steps";
import { ArrowLeftIcon } from "./icons";
import { useShell } from "./ShellProvider";

/**
 * Footer actions (PRD 4.2, 8): Save and continue later (left; hidden when
 * save_later_enabled is off), Back, and Next (Submit application on Review).
 * Mobile: Back is an arrow with aria-label="Back", Save and continue later
 * gets its own row.
 */
export function Footer() {
  const { location, saveLaterEnabled, notSaved, expired, next, back, saveLater, submit, submitState } = useShell();
  const onReview = location?.step === REVIEW_STEP;
  const submitting = onReview && submitState === "submitting";

  if (expired) {
    // Nothing can be saved any more, so the save and move buttons go.
    // A full page load to /apply/start: a fresh session and a new draft.
    return (
      <div className="mt-12 border-t border-off-white pt-6">
        <div role="alert" className="rounded-lg border border-error bg-page p-5">
          <p className="text-error">{shell.expired.message}</p>
          <a
            href="/apply/start"
            className="mt-4 inline-flex min-h-11 items-center justify-center rounded-lg bg-blue px-5 py-2.5 font-medium text-white hover:bg-blue/90"
          >
            {shell.expired.startNew}
          </a>
        </div>
      </div>
    );
  }

  return (
    <div className="mt-12 border-t border-off-white pt-6">
      {/* Always in the page so screen readers announce it when it fills. */}
      <p role="status" className="mb-4 min-h-0 text-sm text-error empty:mb-0">
        {notSaved ? shell.notSaved : ""}
      </p>
      <div className="flex flex-col-reverse gap-3 shell:flex-row shell:items-center">
        {saveLaterEnabled && (
          <Button variant="secondary" onClick={saveLater}>
            {shell.footer.saveLater}
          </Button>
        )}
        <div className="flex items-center gap-3 shell:ml-auto">
          <Button variant="secondary" onClick={back} aria-label={shell.footer.back} className="shrink-0">
            <ArrowLeftIcon className="size-5 shell:hidden" />
            <span className="hidden shell:inline">{shell.footer.back}</span>
          </Button>
          <Button onClick={onReview ? submit : next} aria-disabled={submitting || undefined} className="flex-1 shell:flex-none">
            {submitting ? shell.review.submitting : onReview ? shell.footer.submit : shell.footer.next}
          </Button>
        </div>
      </div>
      <SavedDialog />
    </div>
  );
}

/**
 * "Progress saved", after Save and continue later succeeds (decision 53):
 * the uiText.saving paragraphs, with "Please note" as a small heading. No
 * closing-date line.
 */
function SavedDialog() {
  const { savedOpen, closeSaved } = useShell();
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (savedOpen && !dialog.open) dialog.showModal();
    if (!savedOpen && dialog.open) dialog.close();
  }, [savedOpen]);

  return (
    <dialog
      ref={ref}
      onClose={closeSaved}
      aria-labelledby="saved-title"
      className="m-auto w-[min(32rem,calc(100%-2.5rem))] rounded-xl p-6 text-ink backdrop:bg-ink/50"
    >
      <h2 id="saved-title" className="text-lg font-semibold text-blue">
        {shell.saved.title}
      </h2>
      <div id="saved-body" className="mt-3 space-y-2">
        {shell.saved.body.map((part, i) =>
          typeof part === "string" ? (
            <p key={i}>{part}</p>
          ) : (
            <h3 key={i} className="pt-2 text-sm font-semibold text-ink">
              {part.heading}
            </h3>
          ),
        )}
      </div>
      <div className="mt-6 flex justify-end">
        <Button onClick={closeSaved}>{shell.saved.close}</Button>
      </div>
    </dialog>
  );
}
