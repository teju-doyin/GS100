import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";
import type { Database } from "./types";

/**
 * Refreshes the applicant's Supabase session on each request (PRD 5.7).
 *
 * Server Components cannot write cookies, so an expired access token is
 * refreshed here and the new cookies go both to the page being rendered
 * (request) and to the browser (response). This is not access control:
 * that is row-level security in Postgres.
 */
export async function updateSession(request: NextRequest) {
  let response = NextResponse.next({ request });

  const supabase = createServerClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll: (toSet, headers) => {
          toSet.forEach(({ name, value }) => request.cookies.set(name, value));
          response = NextResponse.next({ request });
          toSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
          // Responses that set auth cookies must never be cached and shared.
          Object.entries(headers).forEach(([key, value]) => response.headers.set(key, value));
        },
      },
    },
  );

  // Verifies the token and refreshes it if it has expired. Nothing else may
  // run between creating the client and this call.
  await supabase.auth.getClaims();

  return response;
}
