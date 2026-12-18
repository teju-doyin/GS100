"use client";

/**
 * Application submitted (PRD 4.3; design screen 06; decision 57), built only
 * from the submit response held in memory: the application is detached and
 * cannot be fetched again, so the page cannot be reopened. In order: check
 * icon and title, thank-you line, the download notice, the Gender Spectrum
 * report with Download PDF (PRD 4.4), What happens next, and the closing
 * line. The answers and categories entered are not repeated: the applicant
 * has just seen them on Review.
 *
 * Desktop: like the application, the card fills the window and scrolls
 * inside it; the page itself never scrolls (decision 47).
 */
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/Button";
import { InfoBox } from "@/components/ui/InfoBox";
import { shell } from "@/content/shell";
import { config, formatDate, keyDate } from "@/lib/config";
import type { Report } from "@/lib/report/report";
import type { Confirmation } from "../(form)/actions";
import { clearConfirmation, readConfirmation } from "./confirmation-store";
import { ReportView } from "./ReportView";

const t = shell.submitted;

export function Submitted() {
  const [confirmation] = useState(readConfirmation);
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    heading.current?.focus();
    return () => clearConfirmation();
  }, []);

  return (
    <div className="min-h-screen bg-page text-body shell:fixed shell:inset-0 shell:flex shell:min-h-0 shell:flex-col shell:bg-blue shell:p-4">
      <main
        id="main-content"
        tabIndex={-1}
        className="thin-scrollbar mx-auto w-full max-w-[1440px] bg-page px-5 py-10 outline-none shell:min-h-0 shell:flex-1 shell:overflow-y-auto shell:rounded-2xl shell:px-14 shell:py-14"
      >
        <div id="confirmation" className="mx-auto max-w-4xl text-ink">
          {confirmation ? (
            <Confirmed c={confirmation} heading={heading} />
          ) : (
            // Reopened or reloaded (decision 66): nothing of the application is left to show.
            <>
              <h1 ref={heading} tabIndex={-1} className="text-2xl font-semibold text-blue focus:outline-none">
                {t.title}
              </h1>
              <p id="confirmation-gone" className="mt-6">
                {t.reopened}
              </p>
            </>
          )}
        </div>
      </main>
      {shell.tagline && (
        <footer className="hidden shrink-0 pt-3 text-center text-sm text-white shell:block">{shell.tagline}</footer>
      )}
    </div>
  );
}

function Confirmed({ c, heading }: { c: Confirmation; heading: React.RefObject<HTMLHeadingElement | null> }) {
  const business = c.businessName;
  const [before, name, after] = t.thankYou(business, config.programmeName);
  const listed = keyDate("List announced");
  const next = t.next({
    closing: config.closingDate ? formatDate(config.closingDate) : null,
    listed: listed ? formatDate(listed) : null,
    summit: null, // No Summit date in config yet: the sentence is shown without it.
  });

  return (
    <>
      <span aria-hidden="true" className="flex size-14 items-center justify-center rounded-full bg-blue text-white">
        <svg viewBox="0 0 24 24" className="size-6" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
          <path d="M5 12.5l4.5 4.5L19 7.5" />
        </svg>
      </span>
      <h1 ref={heading} tabIndex={-1} className="mt-6 text-3xl font-semibold text-blue focus:outline-none">
        {t.title}
      </h1>
      <p id="thank-you" className="mt-4 text-base text-ink">
        {before}
        <strong className="font-semibold">{name}</strong>
        {after}
      </p>

      <InfoBox id="download-now">{t.downloadNow}</InfoBox>

      {c.report ? (
        <ReportView report={c.report} actions={<DownloadPdf report={c.report} />} />
      ) : (
        <p id="report-missing" className="mt-12">
          {t.reportMissing}
        </p>
      )}

      <section aria-labelledby="next-title" className="mt-12">
        <h2 id="next-title" className="text-lg font-semibold text-ink">
          {t.nextTitle}
        </h2>
        <ol id="what-next" className="mt-4 border-t border-off-white">
          {next.map((item, i) => (
            <li key={i} className="flex gap-4 border-b border-off-white py-4">
              <span aria-hidden="true" className="flex size-8 shrink-0 items-center justify-center rounded-full border border-gold text-sm font-semibold text-ink">
                {i + 1}
              </span>
              <div>
                <p className="font-semibold text-blue">{item.title}</p>
                {item.body && <p className="mt-1 text-ink">{item.body}</p>}
              </div>
            </li>
          ))}
        </ol>
      </section>

      <p id="not-commitment" className="mt-8 text-sm text-helper">
        {t.notCommitment}
      </p>
    </>
  );
}

/** Builds the PDF in the browser from the report on this page (PRD 4.4). */
function DownloadPdf({ report }: { report: Report }) {
  const [state, setState] = useState<"idle" | "working" | "failed">("idle");
  const download = async () => {
    if (state === "working") return;
    setState("working");
    try {
      const [{ pdf }, { ReportDocument }] = await Promise.all([import("@react-pdf/renderer"), import("./ReportPdf")]);
      const blob = await pdf(<ReportDocument report={report} siteOrigin={window.location.origin} />).toBlob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = t.pdfFileName;
      document.body.append(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 60_000);
      setState("idle");
    } catch {
      setState("failed");
    }
  };
  return (
    <div className="flex flex-col items-end gap-2">
      <Button id="download-pdf" onClick={() => void download()} aria-disabled={state === "working"}>
        {state === "working" ? t.preparingPdf : t.downloadPdf}
      </Button>
      <p role="status" id="pdf-status" className="text-sm text-error empty:hidden">
        {state === "failed" ? t.pdfFailed : ""}
      </p>
    </div>
  );
}
