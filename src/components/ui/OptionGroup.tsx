"use client";

import type { ReactNode } from "react";
import { toggleOption } from "@/lib/options";
import form from "@/content/form-public.json";
import { RequiredMark } from "./Field";
import { FieldError } from "./FieldError";
import { INVALID_CARD, OptionCard } from "./OptionCard";
import { StatementCard } from "./StatementCard";

export type GroupOption = { value: string | number; label: string; exclusive?: boolean };

type Common = {
  id: string;
  /** Form field name, e.g. "c1_applies". */
  name: string;
  legend: ReactNode;
  helper?: ReactNode;
  error?: string | null;
  options: readonly GroupOption[];
  disabled?: boolean;
  /** The required marker after the legend (decision 52), announced through ARIA. */
  required?: boolean;
};

export type OptionGroupProps = Common &
  (
    | { type: "checkbox"; value: string[]; onChange: (value: string[]) => void }
    | { type: "radio"; appearance?: "option" | "statement"; value: string | number | null; onChange: (value: string | number) => void }
  );

/**
 * A fieldset of option cards or statement cards. In checkbox groups an
 * option marked exclusive ("None of these") clears the others (PRD 5.5).
 *
 * Required (decision 52): the asterisk after the legend is hidden from
 * screen readers. A radio group is a radiogroup with aria-required. ARIA has
 * no required state for a group of tick boxes, so its legend carries
 * uiText.a11y.groupRequired as visually hidden text, announced once with the
 * question; the tick boxes themselves are not marked required (decision 61).
 */
export function OptionGroup(props: OptionGroupProps) {
  const { id, name, legend, helper, error, options, disabled, required } = props;
  const radio = props.type === "radio";
  const helperId = `${id}-helper`;
  const errorId = `${id}-error`;
  const describedBy = [helper && helperId, error && errorId].filter(Boolean).join(" ") || undefined;
  const cardClass = error ? INVALID_CARD : undefined;

  return (
    <fieldset
      id={id}
      role={radio && required ? "radiogroup" : undefined}
      aria-labelledby={radio && required ? `${id}-legend` : undefined}
      aria-required={radio && required ? true : undefined}
      aria-describedby={describedBy}
      aria-invalid={error ? true : undefined}
    >
      <legend id={`${id}-legend`} className="text-base font-medium text-ink">
        {legend}
        <RequiredMark show={!!required} />
        {required && !radio && <span className="sr-only"> {form.uiText.a11y.groupRequired}</span>}
      </legend>
      {helper && (
        <p id={helperId} className="mt-1 text-sm text-helper">
          {helper}
        </p>
      )}
      <div className="mt-3 flex flex-col gap-3">
        {options.map((opt, i) => {
          const key = String(opt.value);
          const inputId = `${id}-${key}`;
          if (props.type === "checkbox") {
            return (
              <OptionCard
                key={key}
                id={inputId}
                type="checkbox"
                name={name}
                value={key}
                label={opt.label}
                disabled={disabled}
                className={cardClass}
                checked={props.value.includes(key)}
                onChange={(e) =>
                  props.onChange(
                    toggleOption(
                      props.value,
                      key,
                      e.target.checked,
                      options.map((o) => ({ value: String(o.value), exclusive: o.exclusive })),
                    ),
                  )
                }
              />
            );
          }
          const checked = props.value !== null && String(props.value) === key;
          const onChange = () => props.onChange(opt.value);
          return props.appearance === "statement" ? (
            <StatementCard
              key={key}
              id={inputId}
              number={i + 1}
              name={name}
              value={key}
              label={opt.label}
              disabled={disabled}
              className={cardClass}
              checked={checked}
              onChange={onChange}
            />
          ) : (
            <OptionCard
              key={key}
              id={inputId}
              type="radio"
              name={name}
              value={key}
              label={opt.label}
              disabled={disabled}
              className={cardClass}
              checked={checked}
              onChange={onChange}
            />
          );
        })}
      </div>
      <FieldError id={errorId} message={error} />
    </fieldset>
  );
}
