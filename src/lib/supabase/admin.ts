import "server-only";
import { createClient } from "@supabase/supabase-js";

/**
 * Service-role client. BYPASSES row-level security.
 *
 * Only for Storage operations the user client is deliberately not allowed to
 * do (issuing signed upload URLs, deleting objects). Always check ownership
 * with createUserClient() first. Never import this from client code.
 */
export function createAdminClient() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    { auth: { persistSession: false, autoRefreshToken: false } },
  );
}
