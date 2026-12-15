"use client";

import { useState, type ReactNode } from "react";
import Image from "next/image";
import { config, isTbc } from "@/lib/config";
import { shell } from "@/content/shell";
import { Footer } from "./Footer";
import { ProgressSummary, StepList } from "./StepList";

/**
 * Application shell (PRD 4.2, 8).
 * Desktop (≥ 860 px): blue page, white rounded card, cream side panel on the
 * left, main area on the right, tagline below the card.
 * Mobile: full-bleed; the side panel becomes a top bar with All steps.
 */
export function Shell({ children }: { children: ReactNode }) {
  // Closed again by StepList's onNavigate when a step is chosen.
  const [stepsOpen, setStepsOpen] = useState(false);

  return (
    <div className="min-h-screen bg-page shell:bg-blue shell:px-6 shell:py-10">
      <div className="mx-auto max-w-[1200px] bg-page shell:flex shell:items-start shell:rounded-2xl shell:p-3">
        {/* Desktop side panel */}
        <aside className="hidden w-[350px] shrink-0 self-stretch rounded-xl bg-cream px-6 py-7 shell:block">
          <Logo />
          <div className="my-6 h-px bg-gold" />
          <ProgressSummary />
          <div className="mt-8">
            <StepList />
          </div>
          <Help />
        </aside>

        {/* Mobile top bar: a header landmark, so its content is in a region (WCAG 1.3.1). */}
        <header className="bg-cream px-5 pt-5 pb-4 shell:hidden">
          <div className="flex items-start justify-between gap-4">
            {/* [TBC] PRD 8: stacked logo (Alitheia above UK Gender Smart 100); no stacked asset yet. */}
            <Logo />
            <button
              type="button"
              onClick={() => setStepsOpen((o) => !o)}
              aria-expanded={stepsOpen}
              aria-controls="mobile-steps"
              className="min-h-11 shrink-0 rounded-lg border border-off-white bg-page px-4 text-sm font-medium text-blue"
            >
              {stepsOpen ? shell.mobile.close : shell.mobile.allSteps}
            </button>
          </div>
          <div className="my-4 h-px bg-gold" />
          <ProgressSummary />
          {stepsOpen && (
            <div id="mobile-steps" className="mt-6">
              <StepList onNavigate={() => setStepsOpen(false)} />
              <Help />
            </div>
          )}
        </header>

        <main id="main-content" tabIndex={-1} className={`min-w-0 outline-none flex-1 px-5 py-8 shell:px-12 shell:py-12 ${stepsOpen ? "hidden shell:block" : ""}`}>
          {children}
          <Footer />
        </main>
      </div>
      <footer className="mt-6 hidden text-center text-sm text-white shell:block">{shell.tagline}</footer>
    </div>
  );
}

function Logo() {
  return (
    <Image
      src="/brand/logo_white_bg.png"
      alt={config.programmeName}
      width={535}
      height={103}
      priority
      // The lockup has a light background; multiply blends it into the cream panel.
      className="h-auto w-[180px] mix-blend-multiply shell:w-[260px]"
    />
  );
}

/** "Need help? {contact email}" (PRD 4.2). The email is [TBC] in config until set. */
function Help() {
  const { label, email } = shell.help;
  return (
    <p className="mt-8 text-sm text-ink">
      {label}{" "}
      {isTbc(email) ? email : (
        <a href={`mailto:${email}`} className="font-medium text-blue underline underline-offset-4">
          {email}
        </a>
      )}
    </p>
  );
}
