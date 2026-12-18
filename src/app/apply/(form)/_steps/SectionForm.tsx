"use client";

/**
 * A section step (Part A, Part B; later D, E, declarations), drawn from
 * docs/form-content.json field by field, in the JSON's order. All wording
 * (labels, helpers, options, placeholders, the eligibility table) comes from
 * the field definitions passed in; nothing is written here.
 *
 * Errors appear only after Next (PRD 5.3), inline under each field, with
 * the messages of form-content.json errorMessages; the shell focuses the
 * first invalid one. Required questions show the marker (decision 52),
 * following requiredWhen and requiredUnless as the answers change. Values are the shapes the shared
 * schemas check (numbers as numbers, option codes, arrays for tick-all).
 */
import { useState } from "react";
import { INVALID_CARD, OptionCard } from "@/components/ui/OptionCard";
import { OptionGroup } from "@/components/ui/OptionGroup";
import { SelectField } from "@/components/ui/SelectField";
import { TextArea } from "@/components/ui/TextArea";
import { TextField } from "@/components/ui/TextField";
import { FieldError } from "@/components/ui/FieldError";
import { fieldContext } from "@/content/errors";
import { filterInput, numberInputText, parseNumberInput, phoneOnly } from "@/lib/numbers";
import { isRequired, isShown, softWarning } from "@/lib/validation/rules";
import type { Field } from "@/lib/validation/form";
import { useShell } from "../_shell/ShellProvider";
import { useAnswer } from "./useAnswer";

/** A field as form-content.json writes it, with its display text. */
export type UiField = Field & {
  label?: string;
  helper?: string;
  placeholder?: string;
  heading?: string;
  eligibilityTable?: { test: string; standard: string }[];
  fields?: UiField[];
};

/** How a field sits in the two-column layout of screen 02 (desktop only). */
export type Layout = "pairs" | "single";

/** Column headings of the eligibility table (PRD 6.1). */
const ELIGIBILITY_HEADINGS = { test: "Test", standard: "Standard" };

/**
 * Browser autofill purposes (WCAG 2.2 1.3.5). Not copy: HTML tokens for the
 * applicant's own business and contact details.
 */
const AUTOCOMPLETE: Record<string, string> = {
  a_business_name: "organization",
  a_website: "url",
  a_contact_name: "name",
  a_contact_role: "organization-title",
  a_contact_email: "email",
  a_contact_phone: "tel",
};

/** Single choices drawn as a drop-down (screen 02); the rest are option cards. */
const DROP_DOWNS = new Set(["a_sector"]);

const WIDE = new Set(["textarea", "group", "checkbox", "multiselect"]);

export function SectionForm({ fields, layout }: { fields: UiField[]; layout: Layout }) {
  const { location, values } = useShell();
  if (!location) return null;
  const all = values(location);

  return (
    <div className={`mt-8 grid gap-x-6 gap-y-7 ${layout === "pairs" ? "shell:grid-cols-2" : ""}`}>
      {fields
        .filter((f) => isShown(f, all))
        .map((f) => (
          <div key={f.id} className={WIDE.has(f.type) || (f.type === "single_select" && !DROP_DOWNS.has(f.id)) ? "col-span-full" : ""}>
            <AnswerField field={f} />
          </div>
        ))}
    </div>
  );
}

/** "B1 Where could your business…": the question code before the label (screen 08). */
export const labelOf = (f: UiField) => (f.code ? `${f.code} ${f.label ?? ""}` : (f.label ?? ""));

/** Is the field required with the answers on the page now (required, requiredWhen, requiredUnless)? */
function useRequired(field: UiField): boolean {
  const { location, values } = useShell();
  return location ? isRequired(field, values(location)) : false;
}

function AnswerField({ field, sub = false }: { field: UiField; sub?: boolean }) {
  switch (field.type) {
    case "group":
      return <GroupField field={field} />;
    case "text":
    case "email":
    case "tel":
      return <TextAnswer field={field} sub={sub} />;
    case "year":
    case "number":
    case "currency_gbp":
      return <NumberAnswer field={field} sub={sub} />;
    case "textarea":
      return <TextAreaAnswer field={field} />;
    case "single_select":
      return DROP_DOWNS.has(field.id) ? <SelectAnswer field={field} /> : <RadioAnswer field={field} />;
    case "multiselect":
      return <CheckboxesAnswer field={field} />;
    case "checkbox":
      return <ConfirmAnswer field={field} />;
    default:
      throw new Error(`No input for field type "${field.type}" (${field.id})`);
  }
}

/** Text, email and phone number. The phone number accepts digits, spaces and a leading + only (decision 51). */
function TextAnswer({ field, sub }: { field: UiField; sub: boolean }) {
  const { value, set, error } = useAnswer(field.id, fieldContext(field));
  const required = useRequired(field);
  const tel = field.type === "tel";
  return (
    <TextField
      id={field.id}
      type={field.type === "text" ? "text" : field.type}
      label={labelOf(field)}
      labelSize={sub ? "sub" : "default"}
      helper={field.helper}
      placeholder={field.placeholder}
      autoComplete={AUTOCOMPLETE[field.id] ?? "off"}
      inputMode={field.id === "a_website" ? "url" : tel ? "tel" : undefined}
      required={required}
      error={error}
      value={typeof value === "string" ? value : ""}
      onChange={(e) => set(tel ? filterInput(e.currentTarget, phoneOnly) : e.target.value)}
    />
  );
}

/**
 * Typed as text (never type="number", which drops what it cannot parse).
 * The employees soft warning (PRD 6.1) shows once the applicant leaves the
 * field, never while typing, and never blocks Next.
 */
function NumberAnswer({ field, sub }: { field: UiField; sub: boolean }) {
  const { value, set, error } = useAnswer(field.id, fieldContext(field));
  const required = useRequired(field);
  const [text, setText] = useState(() => numberInputText(value));
  const [left, setLeft] = useState(() => value !== null && value !== undefined);
  const warning = left ? softWarning(field, value) : null;
  return (
    <TextField
      id={field.id}
      label={labelOf(field)}
      labelSize={sub ? "sub" : "default"}
      helper={field.helper}
      placeholder={field.placeholder}
      prefix={field.type === "currency_gbp" ? "£" : undefined}
      inputMode={field.type === "year" ? "numeric" : "decimal"}
      autoComplete="off"
      required={required}
      error={error}
      notice={warning}
      value={text}
      onChange={(e) => {
        setText(e.target.value);
        set(parseNumberInput(e.target.value));
      }}
      onBlur={() => setLeft(true)}
    />
  );
}

function TextAreaAnswer({ field }: { field: UiField }) {
  const { value, set, error } = useAnswer(field.id, fieldContext(field));
  const required = useRequired(field);
  return (
    <TextArea
      id={field.id}
      label={labelOf(field)}
      helper={field.helper}
      wordLimit={field.wordLimit}
      required={required}
      error={error}
      value={typeof value === "string" ? value : ""}
      onChange={(e) => set(e.target.value)}
    />
  );
}

function SelectAnswer({ field }: { field: UiField }) {
  const { value, set, error } = useAnswer(field.id, fieldContext(field));
  const required = useRequired(field);
  return (
    <SelectField
      id={field.id}
      label={labelOf(field)}
      helper={field.helper}
      required={required}
      error={error}
      options={(field.options ?? []).map((o) => ({ value: String(o.value), label: o.label }))}
      value={typeof value === "string" ? value : ""}
      onChange={(v) => set(v === "" ? null : v)}
    />
  );
}

/**
 * One choice from option cards. Part E has no Clear answer (decision 55): an
 * answer can be changed to another option, and E3 is cleared on save when
 * E2 is not Yes (draft-writes.ts).
 */
function RadioAnswer({ field }: { field: UiField }) {
  const { value, set, error } = useAnswer(field.id, fieldContext(field));
  const required = useRequired(field);
  const chosen = typeof value === "string" || typeof value === "number" ? value : null;
  return (
    <OptionGroup
      type="radio"
      id={field.id}
      name={field.id}
      legend={labelOf(field)}
      helper={field.helper}
      required={required}
      error={error}
      options={field.options ?? []}
      value={chosen}
      onChange={set}
    />
  );
}

/** Tick all that apply; an exclusive option ("None identified") clears the rest (PRD 5.5). */
function CheckboxesAnswer({ field }: { field: UiField }) {
  const { value, set, error } = useAnswer(field.id, fieldContext(field));
  const required = useRequired(field);
  return (
    <OptionGroup
      type="checkbox"
      id={field.id}
      name={field.id}
      legend={labelOf(field)}
      helper={field.helper}
      required={required}
      error={error}
      options={field.options ?? []}
      value={Array.isArray(value) ? (value as string[]) : []}
      onChange={set}
    />
  );
}

/** Two or more answers under one label: turnover, main contact (screen 02). */
function GroupField({ field }: { field: UiField }) {
  const helperId = `${field.id}-helper`;
  return (
    <fieldset aria-describedby={field.helper ? helperId : undefined}>
      <legend className="text-body font-medium text-ink">{field.label}</legend>
      {field.helper && (
        <p id={helperId} className="mt-1 text-sm text-helper">
          {field.helper}
        </p>
      )}
      <div className="mt-3 grid gap-x-6 gap-y-5 shell:grid-cols-2">
        {(field.fields ?? []).map((f) => (
          <AnswerField key={f.id} field={f} sub />
        ))}
      </div>
    </fieldset>
  );
}

/** Confirm you are eligible (PRD 6.1): heading, the eligibility table, then the tick box. */
function ConfirmAnswer({ field }: { field: UiField }) {
  const { value, set, error } = useAnswer(field.id, { kind: "eligibility" });
  const required = useRequired(field);
  const headingId = `${field.id}-heading`;
  const errorId = `${field.id}-error`;
  return (
    <section aria-labelledby={field.heading ? headingId : undefined}>
      {field.heading && (
        <h2 id={headingId} className="text-base font-semibold text-ink">
          {field.heading}
        </h2>
      )}
      {field.eligibilityTable && (
        <div className="mt-4 overflow-x-auto">
          <table className="w-full border-collapse text-left text-sm text-ink">
            <thead>
              <tr className="border-b-2 border-gold">
                <th scope="col" className="py-2 pr-4 font-semibold">
                  {ELIGIBILITY_HEADINGS.test}
                </th>
                <th scope="col" className="py-2 font-semibold">
                  {ELIGIBILITY_HEADINGS.standard}
                </th>
              </tr>
            </thead>
            <tbody>
              {field.eligibilityTable.map((row) => (
                <tr key={row.test} className="border-b border-off-white align-top">
                  <th scope="row" className="py-3 pr-4 font-medium whitespace-nowrap">
                    {row.test}
                  </th>
                  <td className="py-3">{row.standard}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <div className="mt-5">
        <OptionCard
          type="checkbox"
          id={field.id}
          name={field.id}
          label={field.label}
          required={required}
          checked={value === true}
          onChange={(e) => set(e.target.checked)}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? errorId : undefined}
          className={error ? INVALID_CARD : ""}
        />
        <FieldError id={errorId} message={error} />
      </div>
    </section>
  );
}
