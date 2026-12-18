import { Suspense, type ReactNode } from "react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { loadShell } from "./_shell/data";
import { Shell } from "./_shell/Shell";
import { ShellProvider } from "./_shell/ShellProvider";

/**
 * Application steps 1 to 11 (PRD 4.2). The layout stays mounted while the
 * applicant moves between steps, so answers and the save queue live here.
 */
export const metadata: Metadata = { robots: { index: false, follow: false } };

export default function FormLayout({ children }: { children: ReactNode }) {
  return (
    <Suspense fallback={null}>
      <WithDraft>{children}</WithDraft>
    </Suspense>
  );
}

async function WithDraft({ children }: { children: ReactNode }) {
  const data = await loadShell();
  if (!data) redirect("/apply"); // no draft for this browser: start from the landing page
  return (
    <ShellProvider data={data}>
      <Shell>{children}</Shell>
    </ShellProvider>
  );
}
