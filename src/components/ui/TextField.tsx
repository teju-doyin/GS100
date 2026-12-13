import type { InputHTMLAttributes, ReactNode } from "react";
import { Field, controlClass, describedBy } from "./Field";

export type TextFieldProps = Omit<InputHTMLAttributes<HTMLInputElement>, "id"> & {
  id: string;
  label: ReactNode;
  helper?: ReactNode;
  error?: string | null;
};

export function TextField({ id, label, helper, error, className = "", type = "text", ...props }: TextFieldProps) {
  return (
    <Field id={id} label={label} helper={helper} error={error}>
      <input
        id={id}
        type={type}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy(id, { helper, error })}
        className={`${controlClass(!!error)} min-h-11 ${className}`}
        {...props}
      />
    </Field>
  );
}
