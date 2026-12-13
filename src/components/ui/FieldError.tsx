/**
 * Inline error under a field (PRD 5.3). Renders nothing until the form passes
 * a message, so the form decides when errors appear (after Next or Submit).
 */
export function FieldError({ id, message }: { id: string; message?: string | null }) {
  if (!message) return null;
  return (
    <p id={id} className="mt-1.5 text-sm text-error">
      {message}
    </p>
  );
}
