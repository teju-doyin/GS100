"use client";

import { shell } from "@/content/shell";
import { TextArea } from "@/components/ui/TextArea";
import { useAnswer } from "../useAnswer";
import type { StarExample, SubStepUi } from "./types";

/** Input keys of the four STAR answers (schemas.ts). */
const KEYS = { S: "star_situation", T: "star_task", A: "star_action", R: "star_result" } as const;
type Letter = keyof typeof KEYS;

/**
 * Your story (PRD 6.3, screen 03): the instruction line, the expandable
 * example, then Situation, Task, Action and Result, each with its prompt,
 * a text box and a live word counter (PRD 5.4; typing is never blocked).
 */
export function StarStep({ sub, example }: { sub: SubStepUi; example: StarExample }) {
  const labels = Object.fromEntries(sub.fields.map((f) => [f.letter, f.label])) as Record<Letter, string>;
  return (
    <div className="mt-6">
      {sub.instruction && (
        <p className="text-ink">{sub.code ? `${sub.code} ${sub.instruction}` : sub.instruction}</p>
      )}

      <details className="group mt-5 rounded-lg border border-off-white">
        <summary className="flex min-h-11 cursor-pointer list-none items-center [&::-webkit-details-marker]:hidden justify-between gap-3 px-4 py-3 font-medium text-blue">
          {shell.category.starExample}
          <svg aria-hidden="true" viewBox="0 0 20 20" className="size-4 shrink-0 fill-blue transition-transform group-open:rotate-180">
            <path d="M5 7.5h10L10 13z" />
          </svg>
        </summary>
        <div className="border-t border-off-white px-4 py-4 text-sm text-ink">
          <p className="text-helper">{example.note}</p>
          <dl className="mt-3 space-y-3">
            {(Object.keys(KEYS) as Letter[]).map((letter) => (
              <div key={letter}>
                <dt className="font-semibold">{labels[letter]}</dt>
                <dd className="mt-0.5">{example[letter]}</dd>
              </div>
            ))}
          </dl>
        </div>
      </details>

      <div className="mt-8 space-y-8">
        {sub.fields.map((f) => (
          <StarAnswer
            key={f.id}
            letter={f.letter as Letter}
            label={f.label ?? ""}
            prompt={f.prompt}
            wordLimit={f.wordLimit}
            required={f.required === true}
          />
        ))}
      </div>
    </div>
  );
}

function StarAnswer(props: { letter: Letter; label: string; prompt?: string; wordLimit?: number; required: boolean }) {
  const { letter, label, prompt, wordLimit, required } = props;
  const key = KEYS[letter];
  const { value, set, error } = useAnswer(key, { kind: "textarea", label, wordLimit });
  return (
    <div className="flex gap-4">
      <span
        aria-hidden="true"
        className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-blue text-base font-semibold text-white"
      >
        {letter}
      </span>
      <div className="min-w-0 flex-1">
        <TextArea
          id={key}
          label={label}
          helper={prompt}
          wordLimit={wordLimit}
          required={required}
          error={error}
          value={typeof value === "string" ? value : ""}
          onChange={(e) => set(e.target.value)}
        />
      </div>
    </div>
  );
}
