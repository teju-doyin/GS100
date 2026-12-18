"use client";

import { OptionGroup } from "@/components/ui/OptionGroup";
import { labelOf } from "../SectionForm";
import { useAnswer } from "../useAnswer";
import type { SubStepUi } from "./types";

/** What applies to you (PRD 6.3, screen 08): tick all that apply; "None of these" is exclusive (PRD 5.5). */
export function AppliesStep({ sub }: { sub: SubStepUi }) {
  const field = sub.fields[0];
  const { value, set, error } = useAnswer("applies", { kind: "multiselect" });
  return (
    <div className="mt-8">
      <OptionGroup
        type="checkbox"
        id="applies"
        name={field.id}
        legend={labelOf(field)}
        required={field.required === true}
        error={error}
        options={field.options ?? []}
        value={Array.isArray(value) ? (value as string[]) : []}
        onChange={set}
      />
    </div>
  );
}

/**
 * Where you stand (PRD 6.3, screen 09): one of four numbered statements,
 * stored as 1 to 4. Only the statement text is passed on: the spectrum
 * labels in the JSON never reach the page (decision 9).
 */
export function StandStep({ sub }: { sub: SubStepUi }) {
  const field = sub.fields[0];
  const { value, set, error } = useAnswer("where_you_stand", { kind: "stand" });
  const options = (field.options ?? []).map((o) => ({ value: o.value, label: o.label }));
  return (
    <div className="mt-8">
      <OptionGroup
        type="radio"
        appearance="statement"
        id="where_you_stand"
        name={field.id}
        legend={labelOf(field)}
        required={field.required === true}
        error={error}
        options={options}
        value={typeof value === "number" ? value : null}
        onChange={set}
      />
    </div>
  );
}
