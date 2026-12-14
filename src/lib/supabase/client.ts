"use client";

import { createBrowserClient } from "@supabase/ssr";
import type { Database } from "./types";

/**
 * Supabase client in the browser, acting as the signed-in applicant (the
 * public anon key only; row-level security applies). Used for the evidence
 * upload to a one-off signed upload URL issued by the server (PRD 5.6).
 */
export function createBrowserSupabase() {
  return createBrowserClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
  );
}
