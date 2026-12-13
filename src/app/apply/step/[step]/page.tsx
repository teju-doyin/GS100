import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { createUserClient } from "@/lib/supabase/server";
import { LAST_FORM_STEP, parseStep } from "@/lib/steps";

/**
 * PLACEHOLDER: the step forms are not built yet. This page exists so Start
 * application has somewhere to open the draft. It checks the visitor has a
 * draft (row-level security limits the query to their own) and otherwise
 * sends them back to the landing page.
 */
export const metadata: Metadata = { robots: { index: false, follow: false } };

export default function StepPage({ params }: { params: Promise<{ step: string }> }) {
  return (
    <main className="mx-auto w-full max-w-[1120px] px-5 py-16 sm:px-8">
      <Suspense fallback={null}>
        <Step params={params} />
      </Suspense>
    </main>
  );
}

async function Step({ params }: { params: Promise<{ step: string }> }) {
  const step = parseStep((await params).step);
  if (step === null) notFound();

  const db = await createUserClient();
  const { data: draft } = await db.from("applications").select("id").eq("status", "draft").maybeSingle();
  if (!draft) redirect("/apply");

  return (
    <>
      <p className="text-sm text-helper">
        Step {step} of {LAST_FORM_STEP}
      </p>
      <p className="mt-4">[Placeholder: step form not built yet]</p>
    </>
  );
}
