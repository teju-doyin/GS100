import type { InputHTMLAttributes, ReactNode } from "react";
import { RequiredMark } from "./Field";

export type OptionCardProps = Omit<InputHTMLAttributes<HTMLInputElement>, "type" | "children" | "required"> & {
  type: "checkbox" | "radio";
  label: ReactNode;
  /** A required tick box (eligibility, declarations): the marker after its label, and aria-required. */
  required?: boolean;
};

/**
 * Checkbox or radio inside a bordered card (PRD 10.4, screen 08). The whole
 * card is the label, so the whole card is clickable. Selected: blue border
 * and soft blue fill.
 */
export function OptionCard({ type, label, className = "", required, ...props }: OptionCardProps) {
  return (
    <label
      className={
        "flex min-h-11 cursor-pointer items-center gap-4 rounded-xl border border-off-white bg-page px-5 py-4 " +
        "text-body text-ink transition-colors hover:border-input-border " +
        "has-checked:border-blue has-checked:bg-white-soft " +
        "has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-blue " +
        "has-disabled:cursor-not-allowed has-disabled:opacity-50 " +
        className
      }
    >
      <input
        type={type}
        aria-required={required || undefined}
        className="size-5 shrink-0 accent-blue focus-visible:outline-none"
        {...props}
      />
      <span>
        {label}
        <RequiredMark show={!!required} />
      </span>
    </label>
  );
}

/** Red border for cards in a group with an error (PRD 5.3), same as invalid inputs (screen 02). */
export const INVALID_CARD = "border-error! ring-1 ring-error";
