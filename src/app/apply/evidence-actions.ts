"use server";

/**
 * Evidence server actions (PRD 5.6).
 *
 * Upload flow:
 *   1. requestEvidenceUpload  – checks ownership, draft status and quota, then
 *                               returns a one-off signed upload URL token
 *   2. browser uploads        – supabase.storage.from("evidence")
 *                               .uploadToSignedUrl(path, token, file)
 *   3. confirmEvidenceUpload  – checks the file really is a PDF (first bytes
 *                               are %PDF-), then registers it; the database
 *                               trigger re-checks limits using the real size
 *                               from Storage. If refused, the file is deleted.
 *
 * Accepted type: PDF only [DECIDED 2026-12-08].
 *
 * The quota check in step 1 is for a fast, friendly error. The database
 * trigger in step 3 is the real enforcement.
 */

import { randomUUID } from "node:crypto";
import { z } from "zod";
import { createUserClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

const BUCKET = "evidence";
const Category = z.enum(["C1", "C2", "C3", "C4", "C5"]);

type Result<T = undefined> = { ok: true; data: T } | { ok: false; error: string };

const GENERIC_ERROR = "Something went wrong. Please try again.";

/** Turn database errors from the limit trigger into applicant-facing messages. */
function toMessage(err: { hint?: string | null; message?: string; code?: string } | null): string {
  if (!err) return GENERIC_ERROR;
  const known = new Set([
    "evidence_max_items",
    "evidence_max_bytes",
    "evidence_bad_type",
    "evidence_file_missing",
    "application_locked",
  ]);
  if (err.hint && known.has(err.hint) && err.message) return err.message;
  if (err.message?.includes("evidence_link_shape")) return "Links must start with http:// or https://.";
  return GENERIC_ERROR;
}

/** Owned draft check through the user client (RLS limits rows to the owner). */
async function getOwnDraft(applicationId: string) {
  const db = await createUserClient();
  const { data, error } = await db
    .from("applications")
    .select("id, status")
    .eq("id", applicationId)
    .maybeSingle();
  if (error || !data) return { db, error: "Application not found." as const };
  if (data.status !== "draft")
    return { db, error: "Evidence cannot be changed after the application is submitted." as const };
  return { db, error: null };
}

/** True if the stored object starts with the PDF signature "%PDF-". */
async function looksLikePdf(admin: ReturnType<typeof createAdminClient>, path: string) {
  const { data, error } = await admin.storage.from(BUCKET).download(path);
  if (error || !data) return false;
  const head = new Uint8Array(await data.slice(0, 5).arrayBuffer());
  return String.fromCharCode(...head) === "%PDF-";
}

// ---------------------------------------------------------------------------
// 1. Request an upload
// ---------------------------------------------------------------------------
const RequestUpload = z.object({
  applicationId: z.string().uuid(),
  category: Category,
  fileName: z.string().trim().min(1).max(255),
  fileSize: z.number().int().positive(),
  mimeType: z.literal("application/pdf", { message: "Only PDF files are accepted." }),
});

export async function requestEvidenceUpload(
  input: z.infer<typeof RequestUpload>,
): Promise<Result<{ path: string; token: string }>> {
  const parsed = RequestUpload.safeParse(input);
  if (!parsed.success)
    return {
      ok: false,
      error: parsed.error.issues.find((i) => i.path[0] === "mimeType")
        ? "Only PDF files are accepted."
        : "Invalid file details.",
    };
  const { applicationId, category, fileName, fileSize } = parsed.data;

  const { db, error } = await getOwnDraft(applicationId);
  if (error) return { ok: false, error };

  const [{ data: settings }, { data: usage }] = await Promise.all([
    db
      .from("programme_settings")
      .select("evidence_max_items, evidence_max_total_bytes, evidence_allowed_mime_types")
      .single(),
    db
      .from("evidence_usage")
      .select("item_count, total_bytes")
      .eq("application_id", applicationId)
      .eq("category", category)
      .maybeSingle(),
  ]);
  if (!settings) return { ok: false, error: GENERIC_ERROR };

  const items = usage?.item_count ?? 0;
  const bytes = Number(usage?.total_bytes ?? 0);

  if (items >= settings.evidence_max_items)
    return {
      ok: false,
      error: `You have attached the maximum of ${settings.evidence_max_items} items. Remove one to add another.`,
    };
  if (bytes + fileSize > settings.evidence_max_total_bytes)
    return {
      ok: false,
      error: `${fileName} would take this category over the ${Math.round(
        settings.evidence_max_total_bytes / 1048576,
      )} MB limit.`,
    };
  // Random object name; the original name is kept only as a display label.
  const path = `${applicationId}/${category}/${randomUUID()}.pdf`;

  const admin = createAdminClient();
  const { data, error: signErr } = await admin.storage.from(BUCKET).createSignedUploadUrl(path);
  if (signErr || !data) return { ok: false, error: GENERIC_ERROR };

  return { ok: true, data: { path: data.path, token: data.token } };
}

// ---------------------------------------------------------------------------
// 2. Confirm an upload (register it; the trigger enforces limits)
// ---------------------------------------------------------------------------
const ConfirmUpload = z.object({
  applicationId: z.string().uuid(),
  category: Category,
  path: z.string().min(1).max(512),
  fileName: z.string().trim().min(1).max(255),
});

export async function confirmEvidenceUpload(
  input: z.infer<typeof ConfirmUpload>,
): Promise<Result<{ id: string; sizeBytes: number }>> {
  const parsed = ConfirmUpload.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Invalid file details." };
  const { applicationId, category, path, fileName } = parsed.data;

  // Cheap guard before touching Storage; the trigger checks the path too.
  if (!path.startsWith(`${applicationId}/${category}/`))
    return { ok: false, error: "Invalid file details." };

  // The declared type can be faked; check the file's own signature.
  // Ownership first, so we never read or delete someone else's object.
  const { error: ownErr } = await getOwnDraft(applicationId);
  if (ownErr) return { ok: false, error: ownErr };
  const admin = createAdminClient();
  if (!(await looksLikePdf(admin, path))) {
    await admin.storage.from(BUCKET).remove([path]);
    return { ok: false, error: "Only PDF files are accepted." };
  }

  const db = await createUserClient();
  const { data, error } = await db
    .from("evidence_items")
    .insert({
      application_id: applicationId,
      category,
      kind: "file",
      file_name: fileName,
      storage_path: path,
    })
    .select("id, size_bytes")
    .single();

  if (error || !data) {
    // Refused (over the limit, wrong type...): remove the uploaded object.
    await admin.storage.from(BUCKET).remove([path]);
    return { ok: false, error: toMessage(error) };
  }

  return { ok: true, data: { id: data.id, sizeBytes: Number(data.size_bytes) } };
}

// ---------------------------------------------------------------------------
// 3. Add a link
// ---------------------------------------------------------------------------
const AddLink = z.object({
  applicationId: z.string().uuid(),
  category: Category,
  url: z
    .string()
    .trim()
    .max(2048)
    .regex(/^https?:\/\/\S+$/i, "Links must start with http:// or https://."),
});

export async function addEvidenceLink(
  input: z.infer<typeof AddLink>,
): Promise<Result<{ id: string }>> {
  const parsed = AddLink.safeParse(input);
  if (!parsed.success)
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid link." };

  const db = await createUserClient();
  const { data, error } = await db
    .from("evidence_items")
    .insert({
      application_id: parsed.data.applicationId,
      category: parsed.data.category,
      kind: "link",
      url: parsed.data.url,
    })
    .select("id")
    .single();

  if (error || !data) return { ok: false, error: toMessage(error) };
  return { ok: true, data: { id: data.id } };
}

// ---------------------------------------------------------------------------
// 4. Remove an item
// ---------------------------------------------------------------------------
export async function removeEvidence(input: { id: string }): Promise<Result> {
  const id = z.string().uuid().safeParse(input.id);
  if (!id.success) return { ok: false, error: "Invalid item." };

  const db = await createUserClient();
  // RLS only lets the owner delete, and only while the application is a draft.
  const { data, error } = await db
    .from("evidence_items")
    .delete()
    .eq("id", id.data)
    .select("kind, storage_path")
    .maybeSingle();

  if (error) return { ok: false, error: toMessage(error) };
  if (!data) return { ok: false, error: "This item could not be removed." };

  if (data.kind === "file" && data.storage_path) {
    // Row is gone, so this user did own it. Clean up the object.
    await createAdminClient().storage.from(BUCKET).remove([data.storage_path]);
  }
  return { ok: true, data: undefined };
}
