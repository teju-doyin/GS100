import type { ReactNode } from "react";
import form from "@/content/form-public.json";
import { FieldError } from "./FieldError";

/**
 * The required marker after a question (decision 52): "*" from
 * form-content.json. Visual only: the control itself says it is required
 * (aria-required), so screen readers announce it once, as "required".
 */
export function RequiredMark({ show = true }: { show?: boolean }) {
  if (!show) return null;
  return (
    <span aria-hidden="true" data-required-mark="" className="whitespace-nowrap">
      {"\u00a0"}
      {form.config.requiredMarker.symbol}
    </span>
  );
}

export const fieldIds = (id: string) => ({
  helper: `${id}-helper`,
  error: `${id}-error`,
  counter: `${id}-counter`,
  notice: `${id}-notice`,
});

/** Space-separated ids for aria-describedby, skipping parts that are not shown. */
export function describedBy(id: string, parts: { helper?: unknown; error?: unknown; counter?: unknown; notice?: unknown }) {
  const ids = fieldIds(id);
  const list = [
    parts.helper && ids.helper,
    parts.counter && ids.counter,
    parts.notice && ids.notice,
    parts.error && ids.error,
  ].filter(Boolean);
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
  /**
   * A soft warning that never blocks (e.g. PRD 6.1 employees outside 5 to
   * 250). Not an error: no red, announced politely.
   */
  notice?: ReactNode;
  /** "sub": a smaller label for one part of a group (turnover, main contact; screen 02). */
  labelSize?: "default" | "sub";
  /** Shows the required marker after the label (decision 52). */
  required?: boolean;
  children: ReactNode;
};

/** Visible label, optional helper text, the control, then the inline error. */
export function Field({ id, label, helper, error, after, notice, labelSize = "default", required, children }: FieldProps) {
  const ids = fieldIds(id);
  return (
    <div>
      <label
        htmlFor={id}
        className={labelSize === "sub" ? "block text-sm text-ink" : "block text-body font-medium text-ink"}
      >
        {label}
        <RequiredMark show={!!required} />
      </label>
      {helper && (
        <p id={ids.helper} className="mt-1 text-sm text-helper">
          {helper}
        </p>
      )}
      <div className="mt-2">{children}</div>
      {after}
      <FieldNotice id={ids.notice} message={notice} />
      <FieldError id={ids.error} message={error} />
    </div>
  );
}

/** Soft warning under a field. The live region is always there so a new message is announced. */
export function FieldNotice({ id, message }: { id: string; message?: ReactNode }) {
  return (
    <div aria-live="polite">
      {message ? (
        <p id={id} className="mt-1.5 flex items-start gap-2 rounded-md bg-cream px-3 py-2 text-sm text-ink">
          <svg aria-hidden="true" viewBox="0 0 20 20" className="mt-0.5 size-4 shrink-0 fill-blue">
            <path d="M10 2a8 8 0 1 0 0 16 8 8 0 0 0 0-16Zm0 3.5a1.1 1.1 0 1 1 0 2.2 1.1 1.1 0 0 1 0-2.2ZM11.2 14.5H8.8v-1.2h.6V10h-.6V8.8h1.8v4.5h.6v1.2Z" />
          </svg>
          <span>{message}</span>
        </p>
      ) : null}
    </div>
  );
}
