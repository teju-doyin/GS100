import type { InputHTMLAttributes, ReactNode } from "react";

export type OptionCardProps = Omit<InputHTMLAttributes<HTMLInputElement>, "type" | "children"> & {
  type: "checkbox" | "radio";
  label: ReactNode;
};

/**
 * Checkbox or radio inside a bordered card (PRD 10.4, screen 08). The whole
 * card is the label, so the whole card is clickable. Selected: blue border
 * and soft blue fill.
 */
export function OptionCard({ type, label, className = "", ...props }: OptionCardProps) {
  return (
    <label
      className={
        "flex min-h-11 cursor-pointer items-center gap-4 rounded-xl border border-off-white bg-page px-5 py-4 " +
        "text-base text-ink transition-colors hover:border-input-border " +
        "has-checked:border-blue has-checked:bg-white-soft " +
        "has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-blue " +
        "has-disabled:cursor-not-allowed has-disabled:opacity-50 " +
        className
      }
    >
      <input type={type} className="size-5 shrink-0 accent-blue focus-visible:outline-none" {...props} />
      <span>{label}</span>
    </label>
  );
}

/** Red border for cards in a group with an error (PRD 5.3), same as invalid inputs (screen 02). */
export const INVALID_CARD = "border-error! ring-1 ring-error";
