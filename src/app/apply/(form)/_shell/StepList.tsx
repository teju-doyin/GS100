"use client";

import Link from "next/link";
import { shell, stepSubLabel, subStepTitles } from "@/content/shell";
import { locationPath, STEPS, SUB_KEYS, TOTAL_STEPS, type StepGroup } from "@/lib/steps";
import { AlertIcon, CheckIcon, CurrentIcon } from "./icons";
import { useShell } from "./ShellProvider";

const GROUPS: StepGroup[] = ["about", "categories", "finish"];

/** "Step 4 of 11 · Leadership", "40% complete" and the progress bar (PRD 4.2). */
export function ProgressSummary() {
  const { location, percent } = useShell();
  const current = location ? STEPS[location.step - 1] : null;
  return (
    <div>
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 text-sm">
        {current && (
          <p className="font-semibold text-blue">{shell.stepCounter(current.n, TOTAL_STEPS, current.label)}</p>
        )}
        <p className="text-ink">{shell.percent(percent)}</p>
      </div>
      <div
        role="progressbar"
        aria-label={shell.percent(percent)}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={percent}
        className="mt-3 h-1.5 overflow-hidden rounded-full bg-page"
      >
        <div className="h-full rounded-full bg-blue" style={{ width: `${percent}%` }} />
      </div>
    </div>
  );
}

/**
 * Grouped step list with statuses; the current category's sub-steps nested
 * under it, unless the category is not entered (decision 54). idPrefix keeps ids unique: the list is in both the desktop side
 * panel and the mobile dialog.
 */
export function StepList({ onNavigate, idPrefix = "steps" }: { onNavigate?: () => void; idPrefix?: string }) {
  const { location, statuses, subDone, leaveTo, notEntered } = useShell();

  return (
    <nav aria-label="Application steps">
      {GROUPS.map((group) => (
        <div key={group} className="mt-7 first:mt-0">
          <p id={`${idPrefix}-${group}`} className="mb-2 text-xs font-semibold tracking-[0.12em] text-ink uppercase">
            {shell.groups[group]}
          </p>
          <ol aria-labelledby={`${idPrefix}-${group}`} className="space-y-1">
            {STEPS.filter((s) => s.group === group).map((s) => {
              const isCurrent = location?.step === s.n;
              const status = statuses[s.n];
              const skipped = status === "not_entered";
              const showSubs = isCurrent && s.category && !notEntered.includes(s.n);
              const titles = s.category ? subStepTitles(s.category) : {};
              return (
                <li key={s.n}>
                  <Link
                    href={locationPath({ step: s.n, sub: null })}
                    onClick={() => {
                      leaveTo(s.n);
                      onNavigate?.();
                    }}
                    aria-current={isCurrent ? "step" : undefined}
                    className={
                      "flex min-h-11 items-center gap-4 rounded-lg px-3 py-2 " +
                      (isCurrent ? "bg-page shadow-sm" : "hover:bg-page/60")
                    }
                  >
                    <span className="w-5 shrink-0 text-sm text-ink">{s.n}</span>
                    <span className="min-w-0 flex-1">
                      <span className={`block ${isCurrent ? "font-semibold text-blue" : skipped ? "text-helper" : "text-ink"}`}>
                        {s.label}
                      </span>
                      <span className="block text-xs text-helper">{stepSubLabel(s)}</span>
                    </span>
                    <StatusMark status={status} current={isCurrent} />
                  </Link>

                  {showSubs && (
                    <ul className="mt-1 mb-2 space-y-0.5 pl-12">
                      {SUB_KEYS.map((sub) => {
                        const here = location?.sub === sub;
                        const done = (subDone[s.n] ?? []).includes(sub);
                        return (
                          <li key={sub}>
                            <Link
                              href={locationPath({ step: s.n, sub })}
                              onClick={() => {
                                leaveTo(s.n);
                                onNavigate?.();
                              }}
                              aria-current={here ? "step" : undefined}
                              className="flex min-h-9 items-center gap-3 text-sm"
                            >
                              <span
                                aria-hidden="true"
                                className={`size-1.5 rounded-full ${here ? "bg-blue" : done ? "bg-gold" : "border border-ink"}`}
                              />
                              <span className={here ? "font-semibold text-blue" : "text-ink"}>{titles[sub]}</span>
                              {done && !here && <span className="sr-only"> ({shell.status.complete})</span>}
                            </Link>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </li>
              );
            })}
          </ol>
        </div>
      ))}
    </nav>
  );
}

function StatusMark({ status, current }: { status: string; current: boolean }) {
  if (status === "not_entered") return <span className="shrink-0 text-xs text-helper">{shell.status.not_entered}</span>;
  if (status === "needs_attention")
    return (
      <span className="shrink-0 text-error">
        <AlertIcon className="size-4" />
        <span className="sr-only">{shell.status.needs_attention}</span>
      </span>
    );
  if (current)
    return (
      <span className="shrink-0">
        <CurrentIcon className="size-4" />
        <span className="sr-only">{shell.status.current}</span>
      </span>
    );
  if (status === "complete")
    return (
      <span className="shrink-0 text-blue">
        <CheckIcon className="size-4" />
        <span className="sr-only">{shell.status.complete}</span>
      </span>
    );
  return null;
}
