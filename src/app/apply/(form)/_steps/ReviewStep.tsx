"use client";

/**
 * Step 11, Review and submit (PRD 5.3, 5.8; screen 05): header counts, the
 * single-line alert after a failed submit, then one card per section (Part
 * A, B, C1 to C5, D, E, Declarations) with its status pill, a short summary
 * of the answers and Edit. Statuses come from the server (data.ts), which
 * checks the saved answers with the same rules as the submit function.
 *
 * Summary labels: design screen 05 (Part A, B, categories, approved
 * 15 Dec 2026); Part D, E and the declarations show JSON text only.
 */
import Link from "next/link";
import type { ReactNode } from "react";
import { StatusPill } from "@/components/ui/StatusPill";
import form from "@/content/form-public.json";
import { shell } from "@/content/shell";
import { reviewCounts, type ReviewStatus } from "@/lib/progress";
import { locationPath, STEPS, type StepDef, type SubKey } from "@/lib/steps";
import { countWords } from "@/lib/words";
import { useShell } from "../_shell/ShellProvider";

type Option = { value: string | number; label: string };
type AnyField = { id: string; code?: string; label?: string; options?: Option[]; fields?: AnyField[] };

const flat = (fields: AnyField[]): AnyField[] => fields.flatMap((f) => (f.fields ? f.fields : [f]));
const fieldOf = (fields: AnyField[], id: string) => flat(fields).find((f) => f.id === id);
const optionLabel = (f: AnyField | undefined, value: unknown) => f?.options?.find((o) => o.value === value)?.label;
const text = (v: unknown) => (typeof v === "string" && v.trim() ? v : typeof v === "number" ? String(v) : null);

export function ReviewStep() {
  const { review, submitState } = useShell();
  const counts = reviewCounts(review);
  const r = shell.review;
  return (
    <div className="mt-6">
      <p className="flex flex-col gap-1 text-ink shell:flex-row shell:gap-8">
        <span id="categories-entered">
          <strong className="font-semibold text-blue">{counts.categoriesEntered}</strong>
          {r.categoriesEntered(counts.categoriesTotal)}
        </span>
        <span id="sections-ready">
          <strong className="font-semibold text-blue">{counts.sectionsReady}</strong>
          {r.sectionsReady(counts.sectionsTotal)}
        </span>
      </p>

      {/* Always in the page, so screen readers announce it when it fills. */}
      <div role="alert" id="submit-alert" className="empty:hidden">
        {(submitState === "failed" || submitState === "error") && (
          <p tabIndex={-1} className="mt-6 rounded-lg border border-error bg-page px-5 py-3 text-error">
            {submitState === "failed" ? r.failed : r.submitError}
          </p>
        )}
      </div>

      <div className="mt-6 flex flex-col gap-4">
        {STEPS.filter((s) => s.n in review).map((s) => (
          <Card key={s.n} step={s} status={review[s.n]} />
        ))}
      </div>
    </div>
  );
}

function Card({ step, status }: { step: StepDef; status: ReviewStatus }) {
  const { leaveTo } = useShell();
  const titleId = `review-${step.n}-title`;
  const showSummary = status === "complete" || status === "needs_attention";
  return (
    <section
      aria-labelledby={titleId}
      data-review-step={step.n}
      className={`rounded-xl border bg-page p-5 shell:p-6 ${status === "needs_attention" ? "border-error ring-1 ring-error" : "border-off-white"}`}
    >
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        {step.part && step.part !== step.label && <span className="text-sm font-semibold text-ink">{step.part}</span>}
        <h2 id={titleId} className="text-lg font-semibold text-blue">
          {step.label}
        </h2>
        <StatusPill status={status} />
        <Link
          href={locationPath({ step: step.n, sub: null })}
          onClick={() => leaveTo(step.n)}
          aria-describedby={titleId}
          className="inline-flex min-h-11 items-center justify-center rounded-lg border border-off-white bg-page px-5 font-medium text-blue hover:border-input-border max-shell:basis-full max-shell:self-start shell:ml-auto"
        >
          {shell.review.edit}
        </Link>
      </div>
      {showSummary && <Summary step={step} />}
    </section>
  );
}

function Summary({ step }: { step: StepDef }) {
  if (step.category) return <CategorySummary step={step} />;
  if (step.key === "A") return <PartA step={step} />;
  if (step.key === "B") return <PartB step={step} />;
  if (step.key === "D") return <PartD step={step} />;
  if (step.key === "E") return <PartE step={step} />;
  if (step.key === "declarations") return <DeclarationsSummary step={step} />;
  return null;
}

/** Label above, answer below; two columns on desktop (screen 05). */
function Items({ items }: { items: [string, ReactNode][] }) {
  return (
    <dl className="mt-4 grid gap-x-8 gap-y-3 shell:grid-cols-2">
      {items.map(([label, value]) => (
        <div key={label}>
          <dt className="text-sm text-helper">{label}</dt>
          <dd className="mt-0.5 text-ink">{value ?? "–"}</dd>
        </div>
      ))}
    </dl>
  );
}

function useSection(step: StepDef) {
  return useShell().values({ step: step.n, sub: null });
}

function PartA({ step }: { step: StepDef }) {
  const v = useSection(step);
  const s = shell.review.summary;
  const contact = [text(v.a_contact_name), text(v.a_contact_role)].filter(Boolean).join(", ") || null;
  return (
    <Items
      items={[
        [s.businessName, text(v.a_business_name)],
        [s.sector, optionLabel(fieldOf(form.partA.fields as AnyField[], "a_sector"), v.a_sector) ?? null],
        [s.employees, text(v.a_employees_fte)],
        [s.mainContact, contact],
      ]}
    />
  );
}

function PartB({ step }: { step: StepDef }) {
  const v = useSection(step);
  const s = shell.review.summary;
  const b1 = fieldOf(form.partB.fields as AnyField[], "b1_risks");
  const risks = Array.isArray(v.b1_risks) ? v.b1_risks.map((x) => optionLabel(b1, x)).filter(Boolean).join(", ") : "";
  return (
    <Items
      items={[
        [s.risks, risks || null],
        [s.complaint, optionLabel(fieldOf(form.partB.fields as AnyField[], "b3_complaint"), v.b3_complaint) ?? null],
      ]}
    />
  );
}

function CategorySummary({ step }: { step: StepDef }) {
  const { values, evidence } = useShell();
  const s = shell.review.summary;
  const def = form.categories.find((c) => c.code === step.category)!;
  const sub = (key: SubKey) => def.subSteps.find((x) => x.key === key)!.fields as AnyField[];
  const at = (key: SubKey) => values({ step: step.n, sub: key });
  const stand = at("stand").where_you_stand;
  const standLabel = optionLabel(sub("stand")[0], stand);
  const applies = at("applies").applies;
  const appliesText = Array.isArray(applies) ? applies.map((x) => optionLabel(sub("applies")[0], x)).filter(Boolean).join("; ") : "";
  const star = at("star");
  const story = (["S", "T", "A", "R"] as const)
    .map((l, i) => `${l} ${countWords(star[["star_situation", "star_task", "star_action", "star_result"][i]] as string)}`)
    .join(" · ");
  const items = evidence[step.category!]?.length ?? 0;
  return (
    <Items
      items={[
        [s.whereYouStand, typeof stand === "number" && standLabel ? s.statement(stand, standLabel) : null],
        [s.whatApplies, appliesText || null],
        [s.story, story],
        [s.evidence, s.items(items)],
      ]}
    />
  );
}

function PartD({ step }: { step: StepDef }) {
  const v = useSection(step);
  const d = fieldOf(form.partD.fields as AnyField[], "d_anything_else");
  return (
    <dl className="mt-4">
      <dt className="text-sm text-helper">{d?.label}</dt>
      <dd className="mt-0.5 whitespace-pre-line text-ink">{text(v.d_anything_else) ?? "–"}</dd>
    </dl>
  );
}

function PartE({ step }: { step: StepDef }) {
  const v = useSection(step);
  const fields = form.partE.fields as (AnyField & { showWhen?: { field: string; equals: string } })[];
  const shown = fields.filter((f) => !f.showWhen || v[f.showWhen.field] === f.showWhen.equals);
  return <Items items={shown.map((f) => [`${f.code} ${f.label}`, optionLabel(f, v[f.id]) ?? null])} />;
}

/** Each statement as a read-only tick box: screen readers say ticked or not, no new words. */
function DeclarationsSummary({ step }: { step: StepDef }) {
  const v = useSection(step);
  const items = [...form.declarations.required.items, ...form.declarations.optional.items];
  return (
    <ul className="mt-4 flex flex-col gap-2">
      {items.map((i) => (
        <li key={i.id} className="flex items-start gap-3 text-ink">
          <input
            type="checkbox"
            id={`review-${i.id}`}
            checked={v[i.id] === true}
            disabled
            readOnly
            className="mt-1 size-4 shrink-0 accent-blue"
          />
          <label htmlFor={`review-${i.id}`}>{i.label}</label>
        </li>
      ))}
    </ul>
  );
}
