import type { NextRequest } from "next/server";
import { updateSession } from "@/lib/supabase/proxy";

/** Next.js 16 proxy (formerly middleware): keeps the applicant's session fresh. */
export async function proxy(request: NextRequest) {
  const response = await updateSession(request);
  // PRD 4.3, 9.5.2: the confirmation page is never stored or served from a cache.
  if (request.nextUrl.pathname === "/apply/submitted") response.headers.set("Cache-Control", "no-store");
  return response;
}

export const config = {
  // Application pages only. The landing page (/apply itself) never touches
  // the session and stays fully static; "/apply/:path+" needs at least one
  // segment after /apply. Review and admin are added when they are built.
  matcher: ["/apply/:path+"],
};
