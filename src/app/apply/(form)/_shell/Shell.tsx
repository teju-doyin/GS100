"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import Image from "next/image";
import { config } from "@/lib/config";
import { shell } from "@/content/shell";
import { Footer } from "./Footer";
import { ProgressSummary, StepList } from "./StepList";

/** Same as --breakpoint-shell in globals.css (PRD 8). */
const DESKTOP = "(min-width: 53.75rem)";

/**
 * Application shell (PRD 4.2, 8; decisions 36, 37, 47).
 * Desktop (≥ 860 px): blue page with a narrow margin and a white rounded
 * card pinned to the window, so it always fills the screen height and the
 * page itself never scrolls. The cream side panel stays on the left; only
 * the main area scrolls (and the side panel, if its list is taller than the
 * window), with thin scrollbars. The tagline below the card is shown only
 * when it has text (empty for now, decision 49).
 * Mobile and tablet: full-bleed; the side panel becomes a top bar, and All
 * steps opens the step list in a dialog over a dimmed, blurred backdrop.
 */
export function Shell({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-screen bg-page text-body shell:fixed shell:inset-0 shell:flex shell:min-h-0 shell:flex-col shell:bg-blue shell:p-4">
      <div className="mx-auto w-full max-w-[1440px] bg-page shell:flex shell:min-h-0 shell:flex-1 shell:rounded-2xl shell:p-3">
        {/* Desktop side panel: stays put while the main area scrolls. */}
        <aside className="thin-scrollbar hidden w-[340px] shrink-0 overflow-y-auto rounded-xl bg-cream px-6 py-7 shell:block">
          <Logo />
          <div className="my-6 h-px bg-gold" />
          <ProgressSummary />
          <div className="mt-8">
            <StepList />
          </div>
          <Help />
        </aside>

        <MobileBar />

        <main
          id="main-content"
          tabIndex={-1}
          className="thin-scrollbar min-w-0 flex-1 px-5 py-8 outline-none shell:overflow-y-auto shell:px-14 shell:py-10"
        >
          {children}
          <Footer />
        </main>
      </div>
      {shell.tagline && (
        <footer className="hidden shrink-0 pt-3 text-center text-sm text-white shell:block">{shell.tagline}</footer>
      )}
    </div>
  );
}

/**
 * Mobile top bar (a header landmark, so its content is in a region; WCAG
 * 1.3.1). All steps opens a modal dialog: it keeps focus inside, closes on
 * Escape, on a click on the backdrop, on Close and when a step is chosen,
 * and gives focus back to All steps.
 */
function MobileBar() {
  const [open, setOpen] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const d = dialog.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);

  // Widening the window to desktop while it is open: close it, or the page behind stays inert.
  useEffect(() => {
    const mq = window.matchMedia(DESKTOP);
    const onChange = () => mq.matches && setOpen(false);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  return (
    <header className="bg-cream px-5 pt-5 pb-4 shell:hidden">
      <div className="flex items-start justify-between gap-4">
        {/* [TBC] PRD 8: stacked logo (Alitheia above UK Gender Smart 100); no stacked asset yet. */}
        <Logo />
        <button
          type="button"
          ref={trigger}
          onClick={() => setOpen(true)}
          aria-haspopup="dialog"
          aria-expanded={open}
          aria-controls="mobile-steps-dialog"
          className="min-h-11 shrink-0 rounded-lg border border-off-white bg-page px-4 text-sm font-medium text-blue"
        >
          {shell.mobile.allSteps}
        </button>
      </div>
      <div className="my-4 h-px bg-gold" />
      <ProgressSummary />

      <dialog
        ref={dialog}
        id="mobile-steps-dialog"
        aria-label={shell.mobile.allSteps}
        onClose={() => {
          setOpen(false);
          // Back to All steps (Safari never focuses a clicked button). A chosen step then moves focus to its heading.
          trigger.current?.focus();
        }}
        // A click on the backdrop lands on the dialog element itself.
        onClick={(e) => e.target === e.currentTarget && setOpen(false)}
        className="steps-drawer thin-scrollbar fixed inset-y-0 right-auto left-0 m-0 h-dvh max-h-none w-[min(24rem,88vw)] max-w-none overflow-y-auto bg-cream text-body text-ink shadow-xl"
      >
        {/* Fills the drawer, so only a click outside it lands on the dialog element (the backdrop). */}
        <div id="mobile-steps" className="min-h-full px-5 pt-5 pb-8">
          <div className="flex items-start justify-between gap-4">
            <Logo />
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="min-h-11 shrink-0 rounded-lg border border-off-white bg-page px-4 text-sm font-medium text-blue"
            >
              {shell.mobile.close}
            </button>
          </div>
          <div className="my-4 h-px bg-gold" />
          <ProgressSummary />
          <div className="mt-6">
            <StepList idPrefix="mobile-steps" onNavigate={() => setOpen(false)} />
          </div>
          <Help />
        </div>
      </dialog>
    </header>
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
      className="h-auto w-[180px] mix-blend-multiply shell:w-[240px]"
    />
  );
}

/** "Need help? {contact email}" (PRD 4.2). Left out while the email is not set (decision 58). */
function Help() {
  const { label, email } = shell.help;
  if (!email) return null;
  return (
    <p className="mt-8 text-sm text-ink">
      {label}{" "}
      <a href={`mailto:${email}`} className="font-medium text-blue underline underline-offset-4">
        {email}
      </a>
    </p>
  );
}
