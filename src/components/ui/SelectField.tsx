import type { ReactNode, SelectHTMLAttributes } from "react";
import { Field, controlClass, describedBy } from "./Field";

export type SelectFieldProps = Omit<SelectHTMLAttributes<HTMLSelectElement>, "id" | "value" | "onChange"> & {
  id: string;
  label: ReactNode;
  helper?: ReactNode;
  error?: string | null;
  options: readonly { value: string; label: string }[];
  /** "" while nothing is chosen. */
  value: string;
  onChange: (value: string) => void;
};

/**
 * Native drop-down for a single choice (screen 02, Sector). Starts on a blank
 * entry, so nothing is chosen until the applicant picks one; no prompt text
 * is invented for it.
 */
export function SelectField({ id, label, helper, error, options, value, onChange, className = "", required, ...props }: SelectFieldProps) {
  return (
    <Field id={id} label={label} helper={helper} error={error} required={required}>
      <div className="relative">
        <select
          id={id}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          aria-required={required || undefined}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy(id, { helper, error })}
          className={`${controlClass(!!error)} min-h-11 appearance-none pr-10 ${className}`}
          {...props}
        >
          <option value="" />
          {options.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
        <svg
          aria-hidden="true"
          viewBox="0 0 20 20"
          className="pointer-events-none absolute top-1/2 right-4 size-4 -translate-y-1/2 fill-ink"
        >
          <path d="M5 7.5h10L10 13z" />
        </svg>
      </div>
    </Field>
  );
}
