"use client";

/**
 * Application submitted (PRD 4.3; design screen 06), built only from the
 * submit response held in memory: the application is detached and cannot be
 * fetched again, so the page cannot be reopened. In order: check icon and
 * title, thank-you line and categories entered, the answers (read-only, as
 * on Review), the Gender Spectrum report with Download PDF (PRD 4.4), the
 * download-now notice, What happens next, and the closing line.
 */
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/Button";
import { InfoBox } from "@/components/ui/InfoBox";
import type { SectionStatus } from "@/components/ui/StatusPill";
import form from "@/content/form-public.json";
import { shell } from "@/content/shell";
import { config, formatDate, keyDate } from "@/lib/config";
import type { Report } from "@/lib/report/report";
import { STEPS, type StepDef } from "@/lib/steps";
import { isEmpty } from "@/lib/validation/rules";
import type { Confirmation } from "../(form)/actions";
import {
  CategorySummary,
  DeclarationsSummary,
  PartASummary,
  PartBSummary,
  PartDSummary,
  PartESummary,
  SectionCard,
} from "../_answers/Summaries";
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
    <div className="min-h-screen bg-page text-body shell:bg-blue shell:p-4">
      <main id="main-content" tabIndex={-1} className="mx-auto max-w-[1440px] outline-none bg-page px-5 py-10 shell:rounded-2xl shell:px-14 shell:py-14">
        <div id="confirmation" className="mx-auto max-w-4xl text-ink">
          {confirmation ? (
            <Confirmed c={confirmation} heading={heading} />
          ) : (
            <>
              <h1 ref={heading} tabIndex={-1} className="text-2xl font-semibold text-blue focus:outline-none">
                {t.title}
              </h1>
              <p id="confirmation-gone" className="mt-6">
                {t.gone}
              </p>
            </>
          )}
        </div>
      </main>
      <footer className="hidden pt-3 text-center text-sm text-white shell:block">{shell.tagline}</footer>
    </div>
  );
}

function Confirmed({ c, heading }: { c: Confirmation; heading: React.RefObject<HTMLHeadingElement | null> }) {
  const business = String(c.answers.A.a_business_name ?? "");
  const [before, name, after] = t.thankYou(business, config.programmeName);
  const entered = c.categories.filter((x) => x.entered).map((x) => form.categories.find((f) => f.code === x.code)?.title ?? x.code);
  const listed = keyDate("List announced");
  const next = t.next({
    closing: config.closingDate ? formatDate(config.closingDate) : "[TBC]",
    listed: listed ? formatDate(listed) : "[TBC]",
    // No summit date in config yet.
    summit: "[TBC]",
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
      <p id="submitted-categories" className="mt-5 rounded-xl bg-cream px-5 py-4 text-ink">
        {t.categoriesEntered} <strong className="font-semibold text-blue">{entered.join(", ")}</strong>
      </p>

      <section aria-labelledby="answers-title" className="mt-12">
        <h2 id="answers-title" className="text-xl font-semibold text-ink">
          {t.answersTitle}
        </h2>
        <div className="mt-6 flex flex-col gap-4">
          {STEPS.filter((s) => s.key !== "review").map((s) => (
            <AnswerCard key={s.n} step={s} c={c} />
          ))}
        </div>
      </section>

      {c.report ? (
        <ReportView report={c.report} actions={<DownloadPdf report={c.report} />} />
      ) : (
        <p id="report-missing" className="mt-12">
          {t.reportMissing}
        </p>
      )}

      <InfoBox id="download-now">{t.downloadNow}</InfoBox>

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

/** One section's answers, read-only. Pills where the section has no answers, and on a category not entered. */
function AnswerCard({ step, c }: { step: StepDef; c: Confirmation }) {
  const a = c.answers;
  let status: SectionStatus | null = null;
  let body: React.ReactNode = null;
  if (step.category) {
    const cat = c.categories.find((x) => x.code === step.category);
    if (!cat?.entered) status = "not_entered";
    // Not entered: its Where you stand answer only (decision 40).
    if (cat)
      body = (
        <CategorySummary
          code={step.category}
          standOnly={!cat.entered}
          a={{ stand: cat.whereYouStand, applies: cat.applies, star: cat.star, evidenceCount: cat.evidence.length }}
        />
      );
  } else if (step.key === "A") body = <PartASummary v={a.A} />;
  else if (step.key === "B") body = <PartBSummary v={a.B} />;
  else if (step.key === "declarations") body = <DeclarationsSummary v={a.declarations} idPrefix="answers" />;
  else if (step.key === "D" || step.key === "E") {
    const v = a[step.key];
    if (Object.values(v).every(isEmpty)) status = "optional_blank";
    else body = step.key === "D" ? <PartDSummary v={v} /> : <PartESummary v={v} />;
  }
  return (
    <SectionCard step={step} status={status} idPrefix="answers">
      {body}
    </SectionCard>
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
