import type { ReactNode } from "react";
import { FieldError } from "./FieldError";

export const fieldIds = (id: string) => ({
  helper: `${id}-helper`,
  error: `${id}-error`,
  counter: `${id}-counter`,
});

/** Space-separated ids for aria-describedby, skipping parts that are not shown. */
export function describedBy(id: string, parts: { helper?: unknown; error?: unknown; counter?: unknown }) {
  const ids = fieldIds(id);
  const list = [parts.helper && ids.helper, parts.counter && ids.counter, parts.error && ids.error].filter(Boolean);
  return list.length ? list.join(" ") : undefined;
}

/** Shared input styling: grey border, red ring when invalid (screen 02). */
export function controlClass(invalid: boolean) {
  return (
    "block w-full rounded-lg border bg-page px-4 py-2.5 text-base text-ink placeholder:text-helper " +
    "disabled:cursor-not-allowed disabled:bg-off-white/40 " +
    (invalid ? "border-error ring-1 ring-error" : "border-input-border")
  );
}

type FieldProps = {
  id: string;
  label: ReactNode;
  helper?: ReactNode;
  error?: string | null;
  /** Shown between the control and the error, e.g. the word counter. */
  after?: ReactNode;
  children: ReactNode;
};

/** Visible label, optional helper text, the control, then the inline error. */
export function Field({ id, label, helper, error, after, children }: FieldProps) {
  const ids = fieldIds(id);
  return (
    <div>
      <label htmlFor={id} className="block text-base font-medium text-ink">
        {label}
      </label>
      {helper && (
        <p id={ids.helper} className="mt-1 text-sm text-helper">
          {helper}
        </p>
      )}
      <div className="mt-2">{children}</div>
      {after}
      <FieldError id={ids.error} message={error} />
    </div>
  );
}
