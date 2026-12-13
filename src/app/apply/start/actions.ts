"use server";

/**
 * Start application (PRD 5.7).
 *
 *   1. Read save_later_enabled (always read, never hard-coded).
 *   2. If a session exists and save_later_enabled is off: sign out and start
 *      fresh with a new anonymous session [DECIDED 2026-12-13]. The old
 *      draft is left to the 48-hour clean-up.
 *   3. No session: sign in anonymously (Turnstile token passed through).
 *   4. start_application(): creates the draft, or returns the existing one,
 *      so Start application clicked twice opens the same draft.
 *   5. Open the draft at the step the applicant left off (last_step).
 *
 * Any failure returns "unavailable": the page shows the "temporarily
 * unavailable" message, never an error page. Nothing here is logged.
 */

import { redirect } from "next/navigation";
import { createUserClient } from "@/lib/supabase/server";
import { resumePath } from "@/lib/steps";
import { TURNSTILE_FIELD } from "@/lib/turnstile";

export type StartState = { status: "idle" | "unavailable" };

type Db = Awaited<ReturnType<typeof createUserClient>>;

export async function startApplication(_prev: StartState, formData: FormData): Promise<StartState> {
  const path = await openDraft(formData);
  if (!path) return { status: "unavailable" };
  redirect(path); // outside try/catch: redirect() works by throwing
}

async function openDraft(formData: FormData): Promise<string | null> {
  try {
    const db = await createUserClient();

    const { data: settings, error: settingsError } = await db
      .from("programme_settings")
      .select("save_later_enabled")
      .single();
    if (settingsError || !settings) return null;

    // getUser() asks Supabase Auth, so a session whose user no longer exists
    // (deleted by the clean-up) does not count.
    const { data: userData } = await db.auth.getUser();
    let hadSession = Boolean(userData.user);

    if (hadSession && !settings.save_later_enabled) {
      await db.auth.signOut();
      hadSession = false;
    }
    if (!hadSession && !(await signInAnonymously(db, formData))) return null;

    let draft = await db.rpc("start_application");
    if (draft.error && hadSession) {
      // The existing session could not open a draft (e.g. it expired between
      // the check and the call). Start fresh once rather than fail.
      await db.auth.signOut();
      if (!(await signInAnonymously(db, formData))) return null;
      draft = await db.rpc("start_application");
    }
    if (draft.error || !draft.data) return null;

    const { data: row } = await db.from("applications").select("last_step").eq("id", draft.data).single();
    return resumePath(row?.last_step);
  } catch {
    return null;
  }
}

async function signInAnonymously(db: Db, formData: FormData): Promise<boolean> {
  // TURNSTILE: the widget's token, if present. Supabase verifies it once
  // CAPTCHA is switched on in Supabase Auth (see src/lib/turnstile.ts).
  const token = formData.get(TURNSTILE_FIELD);
  const captchaToken = typeof token === "string" && token ? token : undefined;

  const { data, error } = await db.auth.signInAnonymously(captchaToken ? { options: { captchaToken } } : undefined);
  return !error && Boolean(data.session);
}
