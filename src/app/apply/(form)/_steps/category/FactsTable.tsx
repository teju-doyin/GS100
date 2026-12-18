"use client";

import { useState } from "react";
import { controlClass, RequiredMark } from "@/components/ui/Field";
import { FieldError } from "@/components/ui/FieldError";
import { shell } from "@/content/shell";
import { filterInput, numberInputText, numbersOnly, parseNumberInput } from "@/lib/numbers";
import { useAnswer } from "../useAnswer";
import type { SubStepUi } from "./types";

type Figures = Record<string, Record<string, unknown> | undefined>;

/**
 * Facts and figures (PRD 6.3, screen 07): one row per figure, two columns,
 * "36 months ago" and "Now". Desktop: a table with column headings. Below
 * 860 px (PRD 8): each row stacks, with the column label above each input.
 *
 * Each input is named by its row and its column (aria-labelledby), so it
 * reads "C2.1 Number of people in senior management, 36 months ago" in
 * both layouts. Stored as figures = { "C2.1": { ago_36m, now } }.
 */
export function FactsTable({ sub }: { sub: SubStepUi }) {
  const columns = sub.columns ?? [];
  const helperId = "figures-helper";
  return (
    <div>
      {sub.helper && (
        <p id={helperId} className="mt-6 text-ink">
          {sub.helper}
        </p>
      )}
      <table className="mt-6 w-full border-collapse max-shell:block">
        <thead className="max-shell:hidden">
          <tr>
            <td />
            {columns.map((c) => (
              <th
                key={c.key}
                scope="col"
                className="w-[13rem] pb-3 pl-4 text-left text-xs font-semibold tracking-[0.12em] text-ink uppercase"
              >
                {c.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="max-shell:block">
          {sub.fields.map((row) => (
            <tr
              key={row.code}
              className="border-t border-off-white max-shell:grid max-shell:grid-cols-2 max-shell:gap-x-3 max-shell:py-4"
            >
              <th
                scope="row"
                id={`row-${row.code}`}
                className="py-5 pr-4 text-left align-middle font-normal text-ink max-shell:col-span-2 max-shell:pt-0 max-shell:pb-3"
              >
                <span className="font-semibold text-blue">{row.code}</span> {row.label}
                <RequiredMark show={row.required !== false} />
                {row.required === false && <span className="text-helper"> {shell.category.optionalRow}</span>}
              </th>
              {(row.columns ?? []).map((col) => (
                <td key={col} className="py-5 pl-4 align-top max-shell:p-0">
                  <FigureCell
                    rowCode={row.code!}
                    column={col}
                    columnLabel={columns.find((c) => c.key === col)?.label ?? col}
                    percent={row.type === "percentage"}
                    negative={typeof row.min !== "number" || row.min < 0}
                    required={row.required !== false}
                    min={typeof row.min === "number" ? row.min : undefined}
                    max={typeof row.max === "number" ? row.max : undefined}
                    describedBy={sub.helper ? helperId : undefined}
                  />
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/**
 * negative: the row may be below zero (C3.3, gender pay gap). Phone number
 * pads have no minus key, so such cells get the full keyboard. Every cell
 * accepts numbers only; the minus sign only where negative is true.
 */
function FigureCell(props: {
  rowCode: string;
  column: string;
  columnLabel: string;
  percent: boolean;
  negative: boolean;
  required: boolean;
  min?: number;
  max?: number;
  describedBy?: string;
}) {
  const { rowCode, column, columnLabel, percent, negative, required, min, max, describedBy } = props;
  const { value, set, errorAt } = useAnswer("figures", { kind: "figure", min, max });
  const figures = (value && typeof value === "object" ? value : {}) as Figures;
  const key = `figures.${rowCode}.${column}`;
  const error = errorAt(key);
  const [text, setText] = useState(() => numberInputText(figures[rowCode]?.[column]));
  const labelId = `${key}-label`;
  const errorId = `${key}-error`;

  return (
    <div>
      {/* Shown above each input on mobile; on desktop the column heading shows it. */}
      <span id={labelId} className="mb-1.5 block text-sm text-ink shell:sr-only">
        {columnLabel}
      </span>
      <div className="relative">
        {percent && (
          <span aria-hidden="true" className="pointer-events-none absolute inset-y-0 left-4 flex items-center text-ink">
            %
          </span>
        )}
        <input
          id={key}
          type="text"
          inputMode={negative ? "text" : "decimal"}
          autoComplete="off"
          aria-labelledby={`row-${rowCode} ${labelId}`}
          aria-required={required || undefined}
          aria-invalid={error ? true : undefined}
          aria-describedby={[describedBy, error && errorId].filter(Boolean).join(" ") || undefined}
          className={`${controlClass(!!error)} min-h-11 ${percent ? "pl-9" : ""}`}
          value={text}
          onChange={(e) => {
            // Numbers only (decision 38): letters and other characters never appear.
            const clean = filterInput(e.currentTarget, (t) => numbersOnly(t, negative));
            setText(clean);
            const next = { ...figures, [rowCode]: { ...(figures[rowCode] ?? {}), [column]: parseNumberInput(clean) } };
            set(next, key);
          }}
        />
      </div>
      <FieldError id={errorId} message={error} />
    </div>
  );
}
