import { shell } from "@/content/shell";

/** PLACEHOLDER: stands in for a step's content until it is built. */
export function Placeholder() {
  return (
    <div className="mt-10 rounded-lg border border-dashed border-input-border bg-cream/40 p-6 text-helper">
      {shell.placeholder}
    </div>
  );
}
