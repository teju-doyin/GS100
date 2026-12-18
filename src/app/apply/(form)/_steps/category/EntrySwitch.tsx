"use client";

import { useShell } from "../../_shell/ShellProvider";
import type { CategoryUi } from "./types";

/**
 * "Are you entering this category?" (PRD 5.2, screen 07): "Yes, enter it" /
 * "No, don't enter it" (labels from the JSON). Default Yes. A radio pair
 * styled as a segmented control, so arrow keys and screen readers treat it
 * as one choice. No applies at once: the category then asks "Where you
 * stand" only (decision 42); it can be entered again any time.
 */
export function EntrySwitch({ step, entry }: { step: number; entry: CategoryUi["entry"] }) {
  const { notEntered, setEntered } = useShell();
  const entered = !notEntered.includes(step);
  const helperId = `${entry.id}-helper`;

  const option = (value: boolean, label: string) => (
    <label
      className={
        "flex min-h-11 cursor-pointer items-center rounded-lg px-5 text-body transition-colors " +
        "has-checked:bg-page has-checked:font-semibold has-checked:text-blue has-checked:shadow-sm " +
        "has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-blue text-ink"
      }
    >
      <input
        type="radio"
        id={`${entry.id}-${value ? "yes" : "no"}`}
        name={entry.id}
        className="sr-only"
        checked={entered === value}
        onChange={() => setEntered(step, value)}
      />
      {label}
    </label>
  );

  const labelId = `${entry.id}-label`;
  return (
    <div className="mt-8 flex flex-col gap-4 rounded-xl border border-off-white px-6 py-5 shell:flex-row shell:items-center shell:justify-between">
      <div>
        <p id={labelId} className="text-body font-semibold text-ink">
          {entry.label}
        </p>
        {entry.helper && (
          <p id={helperId} className="pt-1 text-sm text-helper">
            {entry.helper}
          </p>
        )}
      </div>
      <div
        role="radiogroup"
        aria-labelledby={labelId}
        aria-describedby={entry.helper ? helperId : undefined}
        className="flex w-fit gap-1 rounded-xl bg-cream p-1"
      >
        {option(true, entry.yesLabel)}
        {option(false, entry.noLabel)}
      </div>
    </div>
  );
}
