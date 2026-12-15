"use client";

import { useEffect, useState } from "react";
import { shell } from "@/content/shell";
import { clearConfirmation, readConfirmation } from "./confirmation-store";

/**
 * PLACEHOLDER confirmation (PRD 4.3): the submit response as it came back.
 * Step 11 builds the real page (answers, the Gender Spectrum report with
 * Download PDF, What happens next) from the same data.
 */
export function Submitted() {
  const [confirmation] = useState(readConfirmation);
  useEffect(() => () => clearConfirmation(), []);

  return (
    <main className="mx-auto max-w-3xl px-5 py-12 text-ink">
      <h1 tabIndex={-1} className="text-3xl font-semibold text-blue">
        {shell.submitted.title}
      </h1>
      {confirmation ? (
        <pre id="confirmation-data" className="mt-8 overflow-x-auto rounded-lg bg-white-soft p-5 text-sm whitespace-pre-wrap">
          {JSON.stringify(confirmation, null, 2)}
        </pre>
      ) : (
        <p id="confirmation-gone" className="mt-6">
          {shell.submitted.gone}
        </p>
      )}
    </main>
  );
}
