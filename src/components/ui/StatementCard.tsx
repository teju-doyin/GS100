import type { InputHTMLAttributes, ReactNode } from "react";

export type StatementCardProps = Omit<InputHTMLAttributes<HTMLInputElement>, "type" | "children"> & {
  number: number;
  label: ReactNode;
};

/**
 * "Where you stand" statement: a radio card numbered 1 to 4 (screen 09).
 * Spectrum labels are never shown here (decision 9). The native radio stays
 * in the page (visually hidden) for keyboard and screen reader use.
 */
export function StatementCard({ number, label, className = "", ...props }: StatementCardProps) {
  return (
    <label
      className={
        "group flex min-h-11 cursor-pointer items-center gap-4 rounded-xl border border-off-white bg-page px-5 py-4 " +
        "text-base text-ink transition-colors hover:border-input-border " +
        "has-checked:border-blue has-checked:bg-white-soft " +
        "has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-blue " +
        "has-disabled:cursor-not-allowed has-disabled:opacity-50 " +
        className
      }
    >
      <input type="radio" className="peer sr-only" {...props} />
      <span
        aria-hidden="true"
        className={
          "flex size-8 shrink-0 items-center justify-center rounded-full border border-input-border text-sm font-semibold text-ink " +
          "peer-checked:border-blue peer-checked:bg-blue peer-checked:text-white"
        }
      >
        {number}
      </span>
      <span>
        <span className="sr-only">Statement {number}: </span>
        {label}
      </span>
    </label>
  );
}
