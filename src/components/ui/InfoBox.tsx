import type { ReactNode } from "react";

/**
 * A short note set apart from the questions (PRD 6.10, Part E). Soft blue
 * fill, as PRD 10.1 gives WHITE_SOFT for info boxes; the blue rule on the
 * left is decoration, the text carries the meaning.
 */
export function InfoBox({ children, id }: { children: ReactNode; id?: string }) {
  return (
    <div id={id} role="note" className="mt-6 max-w-[70ch] rounded-xl border-l-4 border-blue bg-white-soft px-5 py-4 text-ink">
      {children}
    </div>
  );
}
