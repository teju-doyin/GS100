import type { InputHTMLAttributes, ReactNode } from "react";
import { Field, controlClass, describedBy } from "./Field";

export type TextFieldProps = Omit<InputHTMLAttributes<HTMLInputElement>, "id" | "prefix"> & {
  id: string;
  label: ReactNode;
  helper?: ReactNode;
  error?: string | null;
  /** Soft warning under the field (never blocks). */
  notice?: ReactNode;
  labelSize?: "default" | "sub";
  /** Shown inside the box before the value, e.g. "£" (screen 02). Hidden from screen readers. */
  prefix?: string;
};

export function TextField({
  id,
  label,
  helper,
  error,
  notice,
  labelSize,
  prefix,
  className = "",
  type = "text",
  required,
  ...props
}: TextFieldProps) {
  const input = (
    <input
      id={id}
      type={type}
      aria-required={required || undefined}
      aria-invalid={error ? true : undefined}
      aria-describedby={describedBy(id, { helper, error, notice })}
      className={`${controlClass(!!error)} min-h-11 ${prefix ? "pl-9" : ""} ${className}`}
      {...props}
    />
  );
  return (
    <Field id={id} label={label} helper={helper} error={error} notice={notice} labelSize={labelSize} required={required}>
      {prefix ? (
        <div className="relative">
          <span aria-hidden="true" className="pointer-events-none absolute inset-y-0 left-4 flex items-center text-ink">
            {prefix}
          </span>
          {input}
        </div>
      ) : (
        input
      )}
    </Field>
  );
}
