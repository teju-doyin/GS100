import type { NextRequest } from "next/server";
import { updateSession } from "@/lib/supabase/proxy";

/** Next.js 16 proxy (formerly middleware): keeps the applicant's session fresh. */
export async function proxy(request: NextRequest) {
  return updateSession(request);
}

export const config = {
  // Application pages only. The landing page (/apply itself) never touches
  // the session and stays fully static; "/apply/:path+" needs at least one
  // segment after /apply. Review and admin are added when they are built.
  matcher: ["/apply/:path+"],
};
