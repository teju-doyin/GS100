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
 *      errors and removes it if it passed. Other ways of leaving never do.
 *
 * Returns the errors so the browser and server agree. Nothing is logged.
 */

import { z } from "zod";
import { createUserClient } from "@/lib/supabase/server";
import { attentionAfterNext, withVisited } from "@/lib/progress";
import { draftWrites } from "@/lib/draft-writes";
import { stepDef, SUB_KEYS, TOTAL_STEPS } from "@/lib/steps";
import { validateRendered, type Errors } from "@/lib/validation/rendered";

const Input = z.object({
  step: z.number().int().min(1).max(TOTAL_STEPS),
  sub: z.enum(SUB_KEYS).nullable(),
  values: z.record(z.string(), z.unknown()),
  intent: z.enum(["next", "back", "jump", "later"]),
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

  const errors = validateRendered(loc, values);
  if (Object.values(errors).includes("unknown_field")) return { ok: false, retry: false };
  const hasErrors = Object.keys(errors).length > 0;

  try {
    const db = await createUserClient();
    const { data: app, error: readError } = await db
      .from("applications")
      .select("id, visited_steps, attention_steps")
      .eq("status", "draft")
      .maybeSingle();
    if (readError) return { ok: false, retry: true };
    if (!app) return { ok: false, retry: false, reason: "no_draft" };

    const writes = draftWrites(loc, values, errors);

    if (writes.category) {
      const { error } = await db
        .from("application_categories")
        .upsert({ application_id: app.id, category: writes.category.code, ...writes.category.row }, {
          onConflict: "application_id,category",
        });
      if (error) return { ok: false, retry: retryable(error) };
    }
    if (writes.cpp) {
      const { error } = await db
        .from("application_cpp")
        .upsert({ application_id: app.id, ...writes.cpp }, { onConflict: "application_id" });
      if (error) return { ok: false, retry: retryable(error) };
    }

    const leaving = !(intent === "next" && hasErrors);
    const { error } = await db
      .from("applications")
      .update({
        ...writes.applications,
        last_step: to,
        visited_steps: leaving ? withVisited(app.visited_steps, step) : app.visited_steps,
        attention_steps: intent === "next" ? attentionAfterNext(app.attention_steps, step, hasErrors) : app.attention_steps,
      })
      .eq("id", app.id);
    if (error) return { ok: false, retry: retryable(error) };

    return { ok: true, errors };
  } catch {
    return { ok: false, retry: true };
  }
}

/**
 * A database refusal that sending the same answers again cannot fix: bad
 * data (SQLSTATE class 22) or a broken constraint (class 23), e.g. text over
 * a column's length limit. Anything else (network, timeout) is retried.
 */
function retryable(error: { code?: string }): boolean {
  return !/^2[23]/.test(error.code ?? "");
}
