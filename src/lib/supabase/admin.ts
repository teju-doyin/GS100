import "server-only";
import { createClient } from "@supabase/supabase-js";

/**
 * Secret-key (service role) client. BYPASSES row-level security.
 *
 * Only for Storage operations the user client is deliberately not allowed to
 * do (issuing signed upload URLs, deleting objects) and the daily clean-up.
 * Always check ownership with createUserClient() first. Never import this
 * from client code.
 *
 * Refuses to start without the secret key, or with the publishable key by
 * mistake, rather than fail later with confusing permission errors.
 */
export function createAdminClient() {
  const key = process.env.SUPABASE_SECRET_KEY?.trim();
  if (!key || key.startsWith("sb_publishable_")) {
    throw new Error("SUPABASE_SECRET_KEY is not set, or is set to the publishable key.");
  }
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
