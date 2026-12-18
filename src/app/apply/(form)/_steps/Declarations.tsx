"use client";

/**
 * Step 10, Declarations and consent (PRD 6.11): the five required
 * statements under "Tick each statement to submit." and the two optional
 * ones under "Optional.", all from docs/form-content.json. Each is a tick
 * box stored as a boolean on the application; the submit function records
 * the declaration time.
 *
 * decl_5 names the governance charter, privacy notice and entry terms;
 * their links are not decided yet (open question 8), so it shows [TBC].
 */
import { FieldError } from "@/components/ui/FieldError";
import { INVALID_CARD, OptionCard } from "@/components/ui/OptionCard";
import { shell } from "@/content/shell";
import { useAnswer } from "./useAnswer";

type Item = { id: string; label: string; required: boolean };
export type DeclarationGroups = {
  required: { label: string; items: Item[] };
  optional: { label: string; items: Item[] };
};

/** Statements whose documents need links [TBC]. */
const NEEDS_LINKS = new Set(["decl_5"]);

export function Declarations({ groups }: { groups: DeclarationGroups }) {
  return (
    <div className="mt-8 flex flex-col gap-10">
      <Group id="declarations-required" label={groups.required.label} items={groups.required.items} />
      <Group id="declarations-optional" label={groups.optional.label} items={groups.optional.items} />
    </div>
  );
}

function Group({ id, label, items }: { id: string; label: string; items: Item[] }) {
  return (
    <fieldset id={id}>
      <legend className="text-base font-medium text-ink">{label}</legend>
      <div className="mt-3 flex flex-col gap-3">
        {items.map((item) => (
          <Statement key={item.id} item={item} />
        ))}
      </div>
    </fieldset>
  );
}

function Statement({ item }: { item: Item }) {
  const { value, set, error } = useAnswer(item.id);
  const errorId = `${item.id}-error`;
  const linksId = `${item.id}-links`;
  const describedBy = [NEEDS_LINKS.has(item.id) && linksId, error && errorId].filter(Boolean).join(" ") || undefined;
  return (
    <div>
      <OptionCard
        type="checkbox"
        id={item.id}
        name={item.id}
        label={item.label}
        checked={value === true}
        onChange={(e) => set(e.target.checked)}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy}
        className={error ? INVALID_CARD : ""}
      />
      {NEEDS_LINKS.has(item.id) && (
        <p id={linksId} className="mt-2 pl-5 text-sm text-helper">
          {shell.declarations.decl5Links}
        </p>
      )}
      <FieldError id={errorId} message={error} />
    </div>
  );
}
