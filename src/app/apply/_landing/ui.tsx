import type { ReactNode } from "react";
import { START_HREF } from "@/content/landing";

/** Content width from design screen 01 (1120 px between 80 px margins at 1280). */
export function Container({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`mx-auto w-full max-w-[1120px] px-5 sm:px-8 ${className}`}>{children}</div>;
}

type Tone = "blue" | "white";

/**
 * Start application: a plain link so it works without JavaScript. It goes to
 * START_HREF and does nothing else yet (session creation comes later, PRD 5.7).
 */
export function StartLink({ children, tone, className = "" }: { children: ReactNode; tone: Tone; className?: string }) {
  const colours = tone === "blue" ? "bg-blue text-white hover:bg-blue/90" : "bg-page text-blue hover:bg-white-soft";
  return (
    <a
      href={START_HREF}
      className={
        "inline-flex min-h-11 items-center justify-center px-7 py-3 text-center text-sm font-semibold tracking-[0.08em] uppercase " +
        `${colours} ${className}`
      }
    >
      {children}
    </a>
  );
}

/** Big uppercase section heading. Source text stays in sentence case for screen readers. */
export function SectionTitle({ children, id, light = false }: { children: ReactNode; id: string; light?: boolean }) {
  return (
    <h2
      id={id}
      className={`text-4xl leading-[1.05] font-bold tracking-tight whitespace-pre-line uppercase sm:text-5xl ${light ? "text-white" : "text-ink"}`}
    >
      {children}
    </h2>
  );
}

export function Eyebrow({ children, light = false }: { children: ReactNode; light?: boolean }) {
  return (
    <p className={`text-xs font-semibold tracking-[0.2em] uppercase ${light ? "text-white" : "text-ink"}`}>{children}</p>
  );
}
