import type { ReactNode, TextareaHTMLAttributes } from "react";
import { Field, controlClass, describedBy, fieldIds } from "./Field";
import { WordCounter } from "./WordCounter";

export type TextAreaProps = Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, "id" | "value" | "maxLength"> & {
  id: string;
  label: ReactNode;
  helper?: ReactNode;
  error?: string | null;
  /** Controlled value; the word counter reads it. */
  value: string;
  /** Shows a live counter. Never blocks typing: no maxLength (PRD 5.4). */
  wordLimit?: number;
};

export function TextArea({ id, label, helper, error, value, wordLimit, rows = 4, className = "", required, ...props }: TextAreaProps) {
  const counter = wordLimit ? <WordCounter id={fieldIds(id).counter} text={value} limit={wordLimit} /> : null;
  return (
    <Field id={id} label={label} helper={helper} error={error} after={counter} required={required}>
      <textarea
        id={id}
        rows={rows}
        value={value}
        aria-required={required || undefined}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy(id, { helper, error, counter })}
        className={`${controlClass(!!error)} resize-y ${className}`}
        {...props}
      />
    </Field>
  );
}
