export type SectionStatus = "complete" | "needs_attention" | "not_entered" | "optional_blank";

/** Labels from PRD 5.8. Every state has text, so none relies on colour alone. */
const config: Record<SectionStatus, { label: string; className: string }> = {
  complete: { label: "Complete", className: "bg-white-soft text-blue" },
  needs_attention: { label: "Needs attention", className: "border border-error bg-page text-error" },
  not_entered: { label: "Not entered", className: "bg-cream text-helper" },
  optional_blank: { label: "Optional, left blank", className: "bg-cream text-helper" },
};

export function StatusPill({ status }: { status: SectionStatus }) {
  const { label, className } = config[status];
  return (
    <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ${className}`}>
      {status === "needs_attention" && (
        <svg aria-hidden="true" viewBox="0 0 16 16" className="size-3.5" fill="none" stroke="currentColor" strokeWidth="1.5">
          <circle cx="8" cy="8" r="6.5" />
          <path d="M8 4.5v4" strokeLinecap="round" />
          <circle cx="8" cy="11" r="0.75" fill="currentColor" stroke="none" />
        </svg>
      )}
      {label}
    </span>
  );
}
