"use client";

import Link from "next/link";
import { shell } from "@/content/shell";
import { locationPath, SUB_KEYS, type SubKey } from "@/lib/steps";
import type { CategoryCode } from "@/lib/validation";
import { isCategoryBuilt, RENDERED } from "@/lib/validation/rendered";
import { AppliesStep, StandStep } from "../_steps/category/ChoiceSteps";
import { EntrySwitch } from "../_steps/category/EntrySwitch";
import { EvidenceStep } from "../_steps/category/EvidenceStep";
import { FactsTable } from "../_steps/category/FactsTable";
import { StarStep } from "../_steps/category/StarStep";
import type { CategoryUi, StarExample } from "../_steps/category/types";
import { useShell } from "./ShellProvider";
import { Placeholder } from "./Placeholder";

/**
 * A category step (PRD 5.2, 6.3): "Are you entering this category?" on its
 * first sub-step, the five-segment sub-step progress (PRD 5.1), then the
 * current sub-step. A category not entered shows the switch, the
 * not-entered note and "Where you stand" only (decisions 40, 42).
 *
 * Segments: blue = current; gold = complete, meaning the saved answers of
 * that sub-step pass its rules (worked out on the server, see data.ts).
 * Sub-steps not built yet (RENDERED) still show a placeholder.
 */
export function CategoryBody({
  step,
  sub,
  category,
  example,
}: {
  step: number;
  sub: SubKey;
  category: CategoryUi;
  example: StarExample;
}) {
  const { notEntered, subDone, leaveTo } = useShell();
  const code = category.code as CategoryCode;
  const built = isCategoryBuilt(code);
  const titles = Object.fromEntries(category.subSteps.map((s) => [s.key, s.title])) as Record<SubKey, string>;

  if (notEntered.includes(step)) {
    // Not entered (decisions 40, 42): the note, then "Where you stand" only,
    // still required. No sub-step progress: it is the only question.
    const stand = category.subSteps.find((s) => s.key === "stand");
    return (
      <>
        {built && <EntrySwitch step={step} entry={category.entry} />}
        <p id="not-entered-note" className="mt-6 rounded-lg bg-cream px-6 py-4 text-ink">
          {category.entry.notEnteredNote}
        </p>
        {stand && RENDERED.categories[code].stand ? (
          <>
            <h2 className="mt-8 text-lg font-semibold text-ink">{stand.title}</h2>
            <StandStep sub={stand} />
          </>
        ) : (
          <Placeholder />
        )}
      </>
    );
  }

  const index = SUB_KEYS.indexOf(sub);
  const done = subDone[step] ?? [];
  const def = category.subSteps.find((s) => s.key === sub);

  return (
    <>
      {built && sub === "facts" && <EntrySwitch step={step} entry={category.entry} />}
      <ol className="mt-8 grid grid-cols-5 gap-2" aria-label="Sub-steps">
        {SUB_KEYS.map((k, i) => {
          const current = k === sub;
          const complete = done.includes(k);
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
                  data-segment={k}
                  className={`block h-1 rounded-full ${current ? "bg-blue" : complete ? "bg-gold" : "bg-off-white"}`}
                />
                <span className={`mt-2 hidden text-xs shell:block ${current ? "font-semibold text-blue" : "text-ink"}`}>
                  {i + 1} · {titles[k]}
                </span>
                <span className="sr-only shell:hidden">
                  {i + 1} · {titles[k]}
                </span>
                {complete && <span className="sr-only"> ({shell.status.complete})</span>}
              </Link>
            </li>
          );
        })}
      </ol>
      <p className="mt-8 text-sm text-ink">{shell.subStepCounter(index + 1, SUB_KEYS.length)}</p>
      <h2 className="mt-1 text-lg font-semibold text-ink">{titles[sub]}</h2>
      {def && RENDERED.categories[code][sub] ? <SubStep sub={def} code={code} example={example} /> : <Placeholder />}
    </>
  );
}

function SubStep({ sub, code, example }: { sub: CategoryUi["subSteps"][number]; code: CategoryCode; example: StarExample }) {
  switch (sub.key) {
    case "facts":
      return <FactsTable sub={sub} />;
    case "applies":
      return <AppliesStep sub={sub} />;
    case "stand":
      return <StandStep sub={sub} />;
    case "star":
      return <StarStep sub={sub} example={example} />;
    case "evidence":
      return <EvidenceStep sub={sub} code={code} />;
  }
}
