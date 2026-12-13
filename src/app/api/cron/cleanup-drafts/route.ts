/**
 * Daily clean-up of abandoned drafts (save and resume, decided 2026-12-08).
 *
 * 1. run_draft_cleanup() deletes drafts idle for 48 h (setting:
 *    draft_retention_hours), their anonymous users, and queues their files.
 * 2. This route removes queued files from Storage, then clears them from
 *    the queue.
 *
 * Safe to run twice or to miss a day: both steps only act on what is
 * outstanding, so the next run catches up.
 *
 * Called by Vercel Cron (see vercel.json) with "Authorization: Bearer
 * <CRON_SECRET>". To test locally:
 *   curl -H "Authorization: Bearer $CRON_SECRET" http://localhost:3000/api/cron/cleanup-drafts
 */
import type { NextRequest } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

const BUCKET = "evidence";
const BATCH = 100;
const MAX_BATCHES = 50; // stay well inside the function time limit; the rest waits for tomorrow

export async function GET(request: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return new Response("Unauthorized", { status: 401 });
  }

  const admin = createAdminClient();

  // Step 1: database clean-up
  const { data, error: cleanupErr } = await admin.rpc("run_draft_cleanup").single();
  const summary = (data ?? {}) as { drafts_deleted?: number; users_deleted?: number; files_queued?: number };
  if (cleanupErr) {
    console.error("draft cleanup failed:", cleanupErr.code, cleanupErr.message);
    return Response.json({ ok: false, step: "database" }, { status: 500 });
  }

  // Step 2: remove queued files from Storage
  let filesRemoved = 0;
  for (let i = 0; i < MAX_BATCHES; i++) {
    const { data: queued, error: qErr } = await admin
      .from("storage_purge_queue")
      .select("storage_path")
      .order("queued_at")
      .limit(BATCH);
    if (qErr) {
      console.error("purge queue read failed:", qErr.code, qErr.message);
      break;
    }
    if (!queued || queued.length === 0) break;

    const paths = queued.map((q: { storage_path: string }) => q.storage_path);
    const { error: rmErr } = await admin.storage.from(BUCKET).remove(paths);
    if (rmErr) {
      // Leave them queued; tomorrow's run retries.
      console.error("storage remove failed:", rmErr.message);
      break;
    }

    const { error: delErr } = await admin.from("storage_purge_queue").delete().in("storage_path", paths);
    if (delErr) {
      console.error("purge queue clear failed:", delErr.code, delErr.message);
      break;
    }
    filesRemoved += paths.length;
  }

  // Counts only: no personal data in logs.
  console.log("draft cleanup", { ...summary, files_removed: filesRemoved });
  return Response.json({ ok: true, ...summary, files_removed: filesRemoved });
}
