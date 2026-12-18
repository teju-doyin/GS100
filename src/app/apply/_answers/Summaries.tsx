/**
 * Short answer summaries, one per section (PRD 5.8; screen 05). Shared by
 * the Review step (saved draft answers) and the confirmation page (the
 * submit response, PRD 4.3), so both show the answers the same way.
 *
 * Summary labels: design screen 05 (Part A, B, categories, approved
 * 15 Dec 2026); Part D, E and the declarations show JSON text only.
 */
import type { ReactNode } from "react";
import { StatusPill, type SectionStatus } from "@/components/ui/StatusPill";
import form from "@/content/form-public.json";
import { shell } from "@/content/shell";
import type { StepDef } from "@/lib/steps";
import { countWords } from "@/lib/words";

type Option = { value: string | number; label: string };
type AnyField = { id: string; code?: string; label?: string; options?: Option[]; fields?: AnyField[] };
export type Values = Record<string, unknown>;

/** A category's answers, whatever their source. */
export type CategoryAnswers = {
  stand: unknown;
  applies: unknown;
  star: Record<"S" | "T" | "A" | "R", unknown>;
  evidenceCount: number;
};

const flat = (fields: AnyField[]): AnyField[] => fields.flatMap((f) => (f.fields ? f.fields : [f]));
const fieldOf = (fields: AnyField[], id: string) => flat(fields).find((f) => f.id === id);
const optionLabel = (f: AnyField | undefined, value: unknown) => f?.options?.find((o) => o.value === value)?.label;
const text = (v: unknown) => (typeof v === "string" && v.trim() ? v : typeof v === "number" ? String(v) : null);

/**
 * The card around one section: part, title, status pill, an optional action
 * (Edit), then the body. idPrefix keeps ids unique: Next keeps the Review
 * page mounted (hidden) while the confirmation page shows.
 */
export function SectionCard({
  step,
  status,
  action,
  children,
  idPrefix = "review",
}: {
  step: StepDef;
  status: SectionStatus | null;
  action?: (titleId: string) => ReactNode;
  children?: ReactNode;
  idPrefix?: string;
}) {
  const titleId = `${idPrefix}-${step.n}-title`;
  return (
    <section
      aria-labelledby={titleId}
      data-review-step={step.n}
      className={`rounded-xl border bg-page p-5 shell:p-6 ${status === "needs_attention" ? "border-error ring-1 ring-error" : "border-off-white"}`}
    >
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        {step.part && step.part !== step.label && <span className="text-sm font-semibold text-ink">{step.part}</span>}
        <h2 id={titleId} className="text-base font-semibold text-blue">
          {step.label}
        </h2>
        {status && <StatusPill status={status} />}
        {action?.(titleId)}
      </div>
      {children}
    </section>
  );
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

export function PartASummary({ v }: { v: Values }) {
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

export function PartBSummary({ v }: { v: Values }) {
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

/** standOnly: a category not entered, which answers Where you stand only (decision 40). */
export function CategorySummary({ code, a, standOnly = false }: { code: string; a: CategoryAnswers; standOnly?: boolean }) {
  const s = shell.review.summary;
  const def = form.categories.find((c) => c.code === code)!;
  const sub = (key: string) => def.subSteps.find((x) => x.key === key)!.fields as AnyField[];
  const standLabel = optionLabel(sub("stand")[0], a.stand);
  const appliesText = Array.isArray(a.applies) ? a.applies.map((x) => optionLabel(sub("applies")[0], x)).filter(Boolean).join("; ") : "";
  const story = (["S", "T", "A", "R"] as const).map((l) => `${l} ${countWords(typeof a.star[l] === "string" ? a.star[l] : "")}`).join(" · ");
  const stand: [string, ReactNode] = [s.whereYouStand, typeof a.stand === "number" && standLabel ? s.statement(a.stand, standLabel) : null];
  if (standOnly) return <Items items={[stand]} />;
  return (
    <Items
      items={[
        stand,
        [s.whatApplies, appliesText || null],
        [s.story, story],
        [s.evidence, s.items(a.evidenceCount)],
      ]}
    />
  );
}

export function PartDSummary({ v }: { v: Values }) {
  const d = fieldOf(form.partD.fields as AnyField[], "d_anything_else");
  return (
    <dl className="mt-4">
      <dt className="text-sm text-helper">{d?.label}</dt>
      <dd className="mt-0.5 whitespace-pre-line text-ink">{text(v.d_anything_else) ?? "–"}</dd>
    </dl>
  );
}

export function PartESummary({ v }: { v: Values }) {
  const fields = form.partE.fields as (AnyField & { showWhen?: { field: string; equals: string } })[];
  const shown = fields.filter((f) => !f.showWhen || v[f.showWhen.field] === f.showWhen.equals);
  return <Items items={shown.map((f) => [`${f.code} ${f.label}`, optionLabel(f, v[f.id]) ?? null])} />;
}

/** Each statement as a read-only tick box: screen readers say ticked or not, no new words. */
export function DeclarationsSummary({ v, idPrefix = "review" }: { v: Values; idPrefix?: string }) {
  const items = [...form.declarations.required.items, ...form.declarations.optional.items];
  return (
    <ul className="mt-4 flex flex-col gap-2">
      {items.map((i) => (
        <li key={i.id} className="flex items-start gap-3 text-ink">
          <input
            type="checkbox"
            id={`${idPrefix}-${i.id}`}
            checked={v[i.id] === true}
            disabled
            readOnly
            className="mt-1 size-4 shrink-0 accent-blue"
          />
          <label htmlFor={`${idPrefix}-${i.id}`}>{i.label}</label>
        </li>
      ))}
    </ul>
  );
}
