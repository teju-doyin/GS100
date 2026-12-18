/**
 * The Gender Spectrum report on screen (PRD 4.4; docs/design/report/). Every
 * word is in `report`, filled in on the server: this file holds no report
 * text. The PDF (ReportPdf.tsx) draws the same report on two A4 pages.
 */
import type { ReactNode } from "react";
import type { Report, ReportLevel } from "@/lib/report/report";

const eyebrow = "text-xs font-bold tracking-[0.15em] uppercase";

/** Chevrons from sm up; plain blocks on narrow screens. The first has a flat left edge. */
const chevron = (first: boolean) =>
  first
    ? "sm:[clip-path:polygon(0_0,calc(100%_-_14px)_0,100%_50%,calc(100%_-_14px)_100%,0_100%)]"
    : "sm:[clip-path:polygon(0_0,calc(100%_-_14px)_0,100%_50%,calc(100%_-_14px)_100%,0_100%,14px_50%)]";

type Tone = "current" | "other" | "before" | "after" | "plain";
const tones: Record<Tone, string> = {
  current: "bg-page text-blue",
  other: "bg-[#48667a] text-white",
  before: "bg-white-soft text-blue ring-1 ring-blue ring-inset",
  after: "bg-blue text-white",
  plain: "bg-page text-ink",
};

/** The four levels in a row, with optional labels above or below some of them. */
function Strip({
  levels,
  tone,
  above,
  below,
  id,
}: {
  levels: ReportLevel[];
  tone: (n: number) => Tone;
  above?: Record<number, string>;
  below?: Record<number, string>;
  id?: string;
}) {
  const marks = (m: Record<number, string> | undefined, cls: string) =>
    m && (
      <div aria-hidden="true" className={`grid grid-cols-2 gap-1 sm:grid-cols-4 ${cls}`}>
        {levels.map((l) => (
          <span key={l.value} className={`${eyebrow} text-center`}>
            {m[l.value] ?? ""}
          </span>
        ))}
      </div>
    );
  return (
    <div className="mt-6">
      {marks(above, "mb-2 max-sm:hidden")}
      <ol id={id} className="grid grid-cols-2 gap-1 sm:grid-cols-4">
        {levels.map((l, i) => {
          const t = tone(l.value);
          const label = above?.[l.value] ?? below?.[l.value];
          return (
            <li
              key={l.value}
              data-level={l.value}
              data-tone={t}
              aria-current={t === "current" ? "step" : undefined}
              className={`flex min-h-14 items-center justify-center px-6 py-2 text-center text-sm font-semibold ${tones[t]} ${chevron(i === 0)}`}
            >
              <span>
                {l.value} {l.label}
                {/* The marks above and below are visual; on narrow screens and for screen readers they sit here. */}
                {label && <span className="block text-xs font-bold tracking-[0.15em] uppercase sm:sr-only">{label}</span>}
              </span>
            </li>
          );
        })}
      </ol>
      {marks(below, "mt-2 max-sm:hidden")}
    </div>
  );
}

/** Four segments filled up to the level. */
function Bar({ level }: { level: number }) {
  return (
    <div aria-hidden="true" className="mt-2 grid grid-cols-4 gap-0.5">
      {[1, 2, 3, 4].map((n) => (
        <span key={n} className={`h-2 ${n <= level ? "bg-blue" : "bg-off-white"}`} />
      ))}
    </div>
  );
}

function H3({ children, id }: { children: ReactNode; id?: string }) {
  return (
    <h3 id={id} className="text-lg font-bold text-ink uppercase">
      {children}
    </h3>
  );
}

export function ReportView({ report, actions }: { report: Report; actions?: ReactNode }) {
  const { position, categories, nextSteps, caseStudy, about } = report;
  return (
    <section id="report" aria-labelledby="report-title" className="mt-12 rounded-xl border border-off-white p-5 shell:p-8">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className={`${eyebrow} text-blue`}>{report.eyebrow}</p>
          <h2 id="report-title" className="mt-2 text-2xl font-bold text-ink">
            {report.title}
          </h2>
          <p id="report-submitted" className="mt-1 text-helper">
            {report.submittedLine}
          </p>
        </div>
        {actions}
      </div>

      <div id="report-position" className="mt-8 bg-blue p-6 text-white shell:p-8">
        <p className={eyebrow}>{position.eyebrow}</p>
        <p id="report-headline" className="mt-2 max-w-md text-xl leading-tight font-bold shell:text-2xl">
          {position.headline}
        </p>
        <Strip
          id="report-strip"
          levels={report.levels}
          tone={(n) => (n === position.overall ? "current" : "other")}
          below={{ [position.overall]: position.youAreHere }}
        />
        <p id="report-meaning" className="mt-6 border-t border-white/25 pt-6 text-base leading-relaxed">
          {position.meaning}
        </p>
      </div>

      <div className="mt-10">
        <H3>{categories.title}</H3>
        <p className="mt-2 text-ink">{categories.intro}</p>
        <ul className="mt-4 border-t border-off-white">
          {categories.rows.map((row) => (
            <li key={row.code} data-category={row.code} className="border-b border-off-white py-4">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <span className="w-7 text-sm font-bold text-blue">{row.code}</span>
                <span className={`text-base font-semibold ${row.level ? "text-ink" : "text-helper"}`}>{row.title}</span>
                {row.strongestBadge && (
                  <span data-badge className="bg-white-soft px-2 py-1 text-xs font-bold tracking-[0.1em] text-blue uppercase">
                    {row.strongestBadge}
                  </span>
                )}
                <span data-level-label className={`ml-auto font-semibold ${row.level ? "text-blue" : "text-helper"}`}>
                  {row.levelLabel}
                </span>
              </div>
              {row.level && <Bar level={row.level} />}
              {row.youChose && <p className="mt-2 text-ink">{row.youChose}</p>}
            </li>
          ))}
        </ul>
      </div>

      <div id="report-next" className="mt-10">
        <p className={`${eyebrow} text-blue`}>{nextSteps.eyebrow}</p>
        <div className="mt-2">
          <H3>{nextSteps.title}</H3>
        </div>
        <ol className="mt-4 border-t border-off-white">
          {nextSteps.steps.map((s, i) => (
            <li key={i} className="flex items-start gap-5 border-b border-off-white py-4">
              <span aria-hidden="true" className="flex size-8 shrink-0 items-center justify-center rounded-full bg-blue text-sm font-bold text-white">
                {i + 1}
              </span>
              <span className="pt-1 text-base text-ink">{s}</span>
            </li>
          ))}
        </ol>
      </div>

      {caseStudy && (
        <div id="report-case-study" className="mt-10 bg-cream p-6 shell:p-8">
          <p className={`${eyebrow} text-blue`}>{caseStudy.eyebrow}</p>
          <h3 className="mt-3 text-2xl font-bold text-ink">{caseStudy.company}</h3>
          <p className="mt-3 text-base leading-relaxed text-ink">{caseStudy.intro}</p>
          <Strip
            levels={report.levels}
            tone={(n) => (n === caseStudy.from ? "before" : n === caseStudy.to ? "after" : "plain")}
            above={{ [caseStudy.from]: caseStudy.beforeLabel, [caseStudy.to]: caseStudy.afterLabel }}
          />
          <dl className="mt-4 grid gap-3 sm:grid-cols-3">
            {caseStudy.items.map((item) => (
              <div key={item.label} className="border-t-4 border-blue bg-page p-4">
                <dt className={`${eyebrow} text-blue`}>{item.label}</dt>
                <dd className="mt-2 text-ink">{item.text}</dd>
              </div>
            ))}
          </dl>
        </div>
      )}

      <div id="report-about" className="mt-10">
        <H3>{about.title}</H3>
        <ul className="mt-3 list-disc space-y-1 pl-5 text-ink">
          {about.bullets.map((b) => (
            <li key={b}>{b}</li>
          ))}
        </ul>
      </div>
    </section>
  );
}
