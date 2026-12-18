"use server";

/**
 * Silent save (PRD 5.1, 5.7). Called by Next, Back, the side panel and
 * Save and continue later. Runs as the applicant: row-level security and
 * the column grants limit it to their own draft.
 *
 *   1. Validate the values with the shared schemas, checking only what the
 *      page renders (validateRendered). Keys the page does not render are
 *      refused outright.
 *   2. Store the answers (drafts may be incomplete: errors do not stop the
 *      save, the database still enforces codes, shapes and limits).
 *   3. Record progress: last_step = where the applicant is going; the step
 *      is "visited" once left; Next adds it to attention_steps if it has
 *      errors and removes it if it passed (a category: only once every
 *      sub-step passes). Other ways of leaving never do.
 *
 * Returns the errors so the browser and server agree. Nothing is logged.
 */

import { z } from "zod";
import { createUserClient } from "@/lib/supabase/server";
import type { TablesUpdate } from "@/lib/supabase/types";
import { attentionAfterNext, withVisited } from "@/lib/progress";
import { draftWrites } from "@/lib/draft-writes";
import { stepDef, SUB_KEYS, TOTAL_STEPS } from "@/lib/steps";
import { categoryPasses, passingSubSteps, validateRendered, type Errors } from "@/lib/validation/rendered";
import type { Report } from "@/lib/report/report";
import { reportFor } from "@/lib/report/server";

const Input = z.object({
  step: z.number().int().min(1).max(TOTAL_STEPS),
  sub: z.enum(SUB_KEYS).nullable(),
  values: z.record(z.string(), z.unknown()),
  /** entry: the "Are you entering this category?" switch (PRD 5.2); changes no progress. */
  intent: z.enum(["next", "back", "jump", "later", "entry"]),
  /** The step the applicant is going to (stays the same when Next is refused). */
  to: z.number().int().min(1).max(TOTAL_STEPS),
});

export type SaveInput = z.infer<typeof Input>;

/**
 * retry: false means sending the same thing again cannot work.
 * reason "no_draft": this browser's draft no longer exists (deleted by the
 * 48-hour clean-up, or already submitted).
 */
export type SaveResult = { ok: true; errors: Errors } | { ok: false; retry: boolean; reason?: "no_draft" };

export async function saveStep(input: SaveInput): Promise<SaveResult> {
  const parsed = Input.safeParse(input);
  if (!parsed.success) return { ok: false, retry: false };
  const { step, sub, values, intent, to } = parsed.data;
  if (sub && !stepDef(step).category) return { ok: false, retry: false };
  const loc = { step, sub };

  if (Object.values(validateRendered(loc, values)).includes("unknown_field")) return { ok: false, retry: false };

  try {
    const db = await createUserClient();
    const { data: app, error: readError } = await db
      .from("applications")
      .select("id, visited_steps, attention_steps")
      .eq("status", "draft")
      .maybeSingle();
    if (readError) return { ok: false, retry: true };
    if (!app) return { ok: false, retry: false, reason: "no_draft" };

    // Evidence: the browser's count is only a hint. Validate the real count
    // of items stored for this category (PRD 5.6).
    const category = stepDef(step).category;
    let checked = values;
    if (category && sub === "evidence") {
      const { data: usage, error: usageError } = await db
        .from("evidence_usage")
        .select("item_count")
        .eq("application_id", app.id)
        .eq("category", category)
        .maybeSingle();
      if (usageError) return { ok: false, retry: true };
      checked = { ...values, evidence_count: usage?.item_count ?? 0 };
    }
    const errors = validateRendered(loc, checked);
    const hasErrors = Object.keys(errors).length > 0;

    const writes = draftWrites(loc, checked, errors);

    // Child rows: update, else insert. Not an upsert: ON CONFLICT DO UPDATE
    // would also set the key columns, which applicants may not update
    // (column grants). A lost insert race (23505) falls back to the update.
    if (writes.category) {
      const code = writes.category.code;
      // Keys and values were checked by validateRendered and draftWrites.
      const row = writes.category.row as TablesUpdate<"application_categories">;
      const update = () =>
        db.from("application_categories").update(row).eq("application_id", app.id).eq("category", code).select("category");
      let { data: done, error } = await update();
      if (!error && !done?.length) {
        ({ error } = await db.from("application_categories").insert({ application_id: app.id, category: code, ...row }));
        if (error?.code === "23505") ({ data: done, error } = await update());
      }
      if (error) return { ok: false, retry: retryable(error) };
    }
    if (writes.cpp) {
      const row = writes.cpp as TablesUpdate<"application_cpp">;
      const update = () => db.from("application_cpp").update(row).eq("application_id", app.id).select("application_id");
      let { data: done, error } = await update();
      if (!error && !done?.length) {
        ({ error } = await db.from("application_cpp").insert({ application_id: app.id, ...row }));
        if (error?.code === "23505") ({ data: done, error } = await update());
      }
      if (error) return { ok: false, retry: retryable(error) };
    }

    // A category marked Needs attention stays marked while any of its
    // sub-steps still has errors, even when this sub-step passed.
    let stillFailing = false;
    if (category && sub && intent === "next" && !hasErrors && app.attention_steps.includes(step)) {
      const [{ data: saved, error: rowError }, { data: usage, error: usageError }] = await Promise.all([
        db.from("application_categories").select("*").eq("application_id", app.id).eq("category", category).maybeSingle(),
        db.from("evidence_usage").select("item_count").eq("application_id", app.id).eq("category", category).maybeSingle(),
      ]);
      if (rowError || usageError) return { ok: false, retry: true };
      const row = { ...(saved ?? {}), evidence_count: usage?.item_count ?? 0 };
      // Not entered: only Where you stand counts (decision 40).
      stillFailing = !categoryPasses(category, saved?.entered !== false, passingSubSteps(step, row));
    }

    // The entry switch is not leaving the step: no visited or attention change.
    const leaving = intent !== "entry" && !(intent === "next" && hasErrors);
    const { error } = await db
      .from("applications")
      .update({
        ...writes.applications,
        last_step: to,
        visited_steps: leaving ? withVisited(app.visited_steps, step) : app.visited_steps,
        attention_steps: intent === "next" ? attentionAfterNext(app.attention_steps, step, hasErrors, stillFailing) : app.attention_steps,
      })
      .eq("id", app.id);
    if (error) return { ok: false, retry: retryable(error) };

    return { ok: true, errors };
  } catch {
    return { ok: false, retry: true };
  }
}

/** What submit_application returns on success: everything the confirmation page needs (PRD 4.3). */
export type Confirmation = {
  submittedAt: string;
  declaredAt: string;
  answers: Record<"A" | "B" | "D" | "E" | "declarations", Record<string, unknown>>;
  categories: {
    code: string;
    entered: boolean;
    figures: Record<string, Record<string, number | null>> | null;
    applies: string[] | null;
    whereYouStand: number | null;
    star: Record<"S" | "T" | "A" | "R", string | null>;
    evidence: { kind: "file" | "link"; fileName: string | null; sizeBytes: number; url: string | null }[];
  }[];
  spectrum: { overall: number; highest: number; positions: Record<string, number> };
  /**
   * The applicant's Gender Spectrum report, filled in here on the server
   * (PRD 4.4). null only if it could not be built: the application is
   * submitted either way.
   */
  report: Report | null;
};

export type SubmitResult =
  | { ok: true; confirmation: Confirmation }
  /** Some rule failed; `steps` now show Needs attention. */
  | { ok: false; reason: "invalid"; steps: number[] }
  | { ok: false; reason: "no_draft" }
  | { ok: false; reason: "error" };

/**
 * Submit (PRD 5.8). The database function re-checks every rule, records the
 * declaration time, stores the spectrum, locks the application, detaches it
 * and deletes the anonymous user, then returns everything the confirmation
 * page needs: the application cannot be fetched again. Then this browser's
 * (now dead) session cookies are cleared. Nothing is logged.
 */
export async function submitApplication(): Promise<SubmitResult> {
  try {
    const db = await createUserClient();
    const { data, error } = await db.rpc("submit_application");
    if (error || !data || typeof data !== "object" || Array.isArray(data)) return { ok: false, reason: "error" };
    const result = data as { ok: boolean; reason?: string; steps?: number[] } & Partial<Confirmation>;
    if (!result.ok) {
      return result.reason === "no_draft"
        ? { ok: false, reason: "no_draft" }
        : { ok: false, reason: "invalid", steps: result.steps ?? [] };
    }
    const { ok: _ok, ...rest } = result;
    void _ok;
    const confirmation = rest as Omit<Confirmation, "report">;
    // The anonymous user no longer exists; drop its cookies.
    await db.auth.signOut({ scope: "local" }).catch(() => undefined);
    let report: Report | null = null;
    try {
      report = reportFor({
        businessName: String(confirmation.answers.A.a_business_name ?? ""),
        submittedAt: confirmation.submittedAt,
        spectrum: confirmation.spectrum,
      });
    } catch {
      // Already submitted: never fail here. The page says the report is missing.
    }
    return { ok: true, confirmation: { ...confirmation, report } };
  } catch {
    return { ok: false, reason: "error" };
  }
}

/**
 * A database refusal that sending the same answers again cannot fix: bad
 * data (SQLSTATE class 22), a broken constraint (class 23), or a missing
 * privilege (42501). Anything else (network, timeout) is retried.
 */
function retryable(error: { code?: string }): boolean {
  return !/^(2[23]|42501)/.test(error.code ?? "");
}
