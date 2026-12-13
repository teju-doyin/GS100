"use client";

import Link from "next/link";
import { shell } from "@/content/shell";
import { locationPath, SUB_KEYS, type SubKey } from "@/lib/steps";
import { useShell } from "./ShellProvider";
import { Placeholder } from "./Placeholder";

/**
 * A category step: the five-segment sub-step progress (PRD 5.1), then the
 * current sub-step. A skipped category shows the "not entering" panel instead
 * (PRD 5.2; the Are you entering this category? choice is not built yet).
 *
 * Segments: blue = current; gold = complete. Until sub-steps have fields, a
 * sub-step counts as complete once the category has been visited and left.
 */
export function CategoryBody({ step, sub, titles }: { step: number; sub: SubKey; titles: Record<string, string> }) {
  const { notEntered, visited, leaveTo } = useShell();

  if (notEntered.includes(step)) {
    return (
      <div className="mt-10 rounded-lg bg-cream p-6 text-ink">
        {/* PRD 5.2 wording. */}
        You are not entering this category
      </div>
    );
  }

  const index = SUB_KEYS.indexOf(sub);
  return (
    <>
      <ol className="mt-8 grid grid-cols-5 gap-2" aria-label="Sub-steps">
        {SUB_KEYS.map((k, i) => {
          const current = k === sub;
          const done = !current && visited.includes(step);
          return (
            <li key={k}>
              <Link
                href={locationPath({ step, sub: k })}
                onClick={() => leaveTo(step)}
                aria-current={current ? "step" : undefined}
                className="block min-h-11 pt-0"
              >
                <span
                  aria-hidden="true"
                  className={`block h-1 rounded-full ${current ? "bg-blue" : done ? "bg-gold" : "bg-off-white"}`}
                />
                <span className={`mt-2 hidden text-xs shell:block ${current ? "font-semibold text-blue" : "text-ink"}`}>
                  {i + 1} · {titles[k]}
                </span>
                <span className="sr-only shell:hidden">
                  {i + 1} · {titles[k]}
                </span>
                {done && <span className="sr-only"> ({shell.status.complete})</span>}
              </Link>
            </li>
          );
        })}
      </ol>
      <p className="mt-8 text-sm text-ink">{shell.subStepCounter(index + 1, SUB_KEYS.length)}</p>
      <h2 className="mt-1 text-xl font-semibold text-ink">{titles[sub]}</h2>
      <Placeholder />
    </>
  );
}
