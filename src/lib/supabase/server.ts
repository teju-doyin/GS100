import "server-only";
import { io } from "next/cache";
import { cookies } from "next/headers";
import { createServerClient } from "@supabase/ssr";
import type { Database } from "./types";

/**
 * Supabase client acting as the signed-in user. Row-level security applies.
 * Use this for every database read and write by default.
 */
export async function createUserClient() {
  const cookieStore = await cookies();
  // The Supabase client reads the current time (token expiry). With partial
  // prefetching, cookies() can resolve during a prefetch prerender, so stop
  // the prerender here: per-applicant data is never part of a prerender.
  // In real requests and server actions io() resolves at once.
  await io();
  return createServerClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll: () => cookieStore.getAll(),
        setAll: (toSet) => {
          try {
            toSet.forEach(({ name, value, options }) => cookieStore.set(name, value, options));
          } catch {
            // Called from a Server Component; src/proxy.ts refreshes the session instead.
          }
        },
      },
    },
  );
}
