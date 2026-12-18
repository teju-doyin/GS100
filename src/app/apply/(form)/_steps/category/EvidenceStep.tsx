"use client";

import { useState, type DragEvent } from "react";
import { useRouter } from "next/navigation";
import { shell } from "@/content/shell";
import { config } from "@/lib/config";
import { fileSize, fits, gaugeLevel, isLink, mb, wholeMb } from "@/lib/evidence";
import { createBrowserSupabase } from "@/lib/supabase/client";
import type { CategoryCode } from "@/lib/validation";
import { Button } from "@/components/ui/Button";
import { controlClass, RequiredMark } from "@/components/ui/Field";
import { errorMessages } from "@/content/errors";
import { FieldError } from "@/components/ui/FieldError";
import { addEvidenceLink, confirmEvidenceUpload, removeEvidence, requestEvidenceUpload } from "../../../evidence-actions";
import type { EvidenceItem } from "../../_shell/data";
import { useShell } from "../../_shell/ShellProvider";
import { useAnswer } from "../useAnswer";
import type { SubStepUi } from "./types";

const copy = shell.evidence;
const PDF = "application/pdf";

/**
 * Evidence (PRD 5.6, screen 04): the per-category note and helper, the
 * storage gauge, the upload area and link field (replaced by the maximum
 * message at 3 items), and the list of items, each removable. PDF only.
 *
 * Every change goes straight to the server (evidence-actions.ts); the
 * database trigger is the real limit. The checks here only give a quick,
 * friendly answer. Next validates the number of items (at least one); the
 * server recounts them itself.
 */
export function EvidenceStep({ sub, code }: { sub: SubStepUi; code: CategoryCode }) {
  const router = useRouter();
  const { applicationId, evidence, evidenceLimits } = useShell();
  const { set: setCount, error } = useAnswer("evidence_count", { kind: "evidence" });
  const required = (sub.fields[0]?.minItems ?? 0) > 0;
  const { maxItems, maxTotalBytes } = evidenceLimits;
  const maxMb = wholeMb(maxTotalBytes);

  // Server items, with this visit's additions and removals applied until the refresh arrives.
  const [added, setAdded] = useState<EvidenceItem[]>([]);
  const [removed, setRemoved] = useState<Set<string>>(new Set());
  const server = evidence[code] ?? [];
  const items = [...server, ...added.filter((a) => !server.some((s) => s.id === a.id))].filter((i) => !removed.has(i.id));

  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [link, setLink] = useState("");

  const used = items.reduce((n, i) => n + i.sizeBytes, 0);
  const full = items.length >= maxItems;
  const level = gaugeLevel(used, maxTotalBytes, config.evidence.gaugeWarnAt);
  const share = maxTotalBytes > 0 ? Math.min(1, used / maxTotalBytes) : 1;

  const changed = (count: number) => {
    setCount(count);
    router.refresh();
  };

  async function upload(files: File[]) {
    setMessage(null);
    setBusy(true);
    let count = items.length;
    let bytes = used;
    for (const file of files) {
      if (count >= maxItems) {
        setMessage(copy.maxReached(maxItems));
        break;
      }
      if (file.type !== PDF) {
        setMessage(copy.notPdf);
        continue;
      }
      if (!fits(bytes, file.size, maxTotalBytes)) {
        setMessage(copy.tooBig(file.name, maxMb));
        continue;
      }
      const request = await requestEvidenceUpload({
        applicationId,
        category: code,
        fileName: file.name,
        fileSize: file.size,
        mimeType: PDF,
      }).catch(() => null);
      if (!request?.ok) {
        setMessage(request?.error ?? copy.failed);
        continue;
      }
      const { error: uploadError } = await createBrowserSupabase()
        .storage.from("evidence")
        .uploadToSignedUrl(request.data.path, request.data.token, file, { contentType: PDF });
      if (uploadError) {
        setMessage(copy.failed);
        continue;
      }
      const confirmed = await confirmEvidenceUpload({
        applicationId,
        category: code,
        path: request.data.path,
        fileName: file.name,
      }).catch(() => null);
      if (!confirmed?.ok) {
        setMessage(confirmed?.error ?? copy.failed);
        continue;
      }
      count++;
      bytes += confirmed.data.sizeBytes;
      const item: EvidenceItem = { id: confirmed.data.id, kind: "file", fileName: file.name, sizeBytes: confirmed.data.sizeBytes, url: null };
      setAdded((a) => [...a, item]);
    }
    setBusy(false);
    changed(count);
  }

  async function addLink() {
    setMessage(null);
    if (!isLink(link)) {
      setMessage(errorMessages.link);
      return;
    }
    setBusy(true);
    const result = await addEvidenceLink({ applicationId, category: code, url: link.trim() }).catch(() => null);
    setBusy(false);
    if (!result?.ok) {
      setMessage(result?.error ?? copy.failed);
      return;
    }
    setAdded((a) => [...a, { id: result.data.id, kind: "link", fileName: null, sizeBytes: 0, url: link.trim() }]);
    setLink("");
    changed(items.length + 1);
  }

  async function remove(item: EvidenceItem) {
    setMessage(null);
    setBusy(true);
    const result = await removeEvidence({ id: item.id }).catch(() => null);
    setBusy(false);
    if (!result?.ok) {
      setMessage(result?.error ?? copy.failed);
      return;
    }
    setRemoved((r) => new Set(r).add(item.id));
    changed(items.length - 1);
  }

  const onDrop = (e: DragEvent) => {
    e.preventDefault();
    if (!busy && !full) void upload([...e.dataTransfer.files]);
  };

  return (
    <div className="mt-6">
      {sub.note && <p className="font-semibold text-ink">{sub.note}</p>}
      <p className="mt-3 text-sm text-ink">{copy.helper}</p>

      {/* Storage gauge (PRD 5.6) */}
      <div className="mt-5 rounded-lg border border-off-white px-4 py-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2 text-sm text-ink">
          <p id="evidence-used">
            <strong className="font-semibold text-blue">{copy.used(mb(used), maxMb).amount}</strong>
            {copy.used(mb(used), maxMb).rest}
          </p>
          <p>{copy.items(items.length, maxItems)}</p>
        </div>
        <div
          role="meter"
          aria-labelledby="evidence-used"
          aria-valuemin={0}
          aria-valuemax={maxTotalBytes}
          aria-valuenow={used}
          aria-valuetext={`${mb(used)} MB`}
          className="mt-2 h-2 overflow-hidden rounded-full bg-off-white"
        >
          <div
            className={`h-full rounded-full ${level === "full" ? "bg-error" : level === "warn" ? "bg-gold" : "bg-blue"}`}
            style={{ width: `${share * 100}%` }}
          />
        </div>
        <p className="mt-2 text-xs text-ink">{copy.left(mb(Math.max(0, maxTotalBytes - used)), maxMb)}</p>
      </div>

      {full ? (
        <p className="mt-5 rounded-lg bg-cream px-4 py-3 text-ink">{copy.maxReached(maxItems)}</p>
      ) : (
        <>
          {/* Upload area: the whole box is the label of the file input. */}
          <label
            onDragOver={(e) => e.preventDefault()}
            onDrop={onDrop}
            className={
              "mt-5 flex cursor-pointer flex-col items-center gap-2 rounded-xl border border-dashed px-6 py-8 text-center " +
              "has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-blue " +
              (error ? "border-error ring-1 ring-error" : "border-input-border")
            }
          >
            <input
              id="evidence_count"
              type="file"
              accept={PDF}
              multiple
              disabled={busy}
              className="sr-only"
              aria-required={required || undefined}
              aria-invalid={error ? true : undefined}
              aria-describedby={error ? "evidence_count-error" : undefined}
              onChange={(e) => {
                const files = [...(e.target.files ?? [])];
                e.target.value = "";
                if (files.length) void upload(files);
              }}
            />
            <svg aria-hidden="true" viewBox="0 0 24 24" className="size-6 fill-none stroke-blue stroke-2">
              <path d="M12 16V4m0 0-5 5m5-5 5 5M4 16v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            <span className="font-semibold text-blue">
              {copy.chooseFiles}
              <RequiredMark show={required} />
            </span>
            <span className="text-sm text-ink">{copy.uploadHint(maxItems, maxMb)}</span>
          </label>
          <FieldError id="evidence_count-error" message={error} />

          <div className="mt-6">
            <label htmlFor="evidence-link" className="block text-body font-medium text-ink">
              {copy.linkLabel}
            </label>
            <div className="mt-2 flex gap-3">
              <input
                id="evidence-link"
                type="url"
                inputMode="url"
                autoComplete="off"
                placeholder={copy.linkPlaceholder}
                className={`${controlClass(false)} min-h-11`}
                value={link}
                onChange={(e) => setLink(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    void addLink();
                  }
                }}
              />
              <Button variant="secondary" className="shrink-0" disabled={busy} onClick={() => void addLink()}>
                {copy.addLink}
              </Button>
            </div>
          </div>
        </>
      )}

      <div aria-live="polite" className="mt-3 text-sm">
        {busy && <p className="text-ink">{copy.uploading}</p>}
        {message && <p className="text-error">{message}</p>}
      </div>

      {items.length > 0 && (
        <div className="mt-6">
          <h3 className="text-sm font-semibold text-ink">{copy.attached(items.length)}</h3>
          <ul className="mt-3 space-y-3">
            {items.map((item) => (
              <li key={item.id} className="flex items-center gap-4 rounded-lg border border-off-white px-4 py-3">
                <svg aria-hidden="true" viewBox="0 0 24 24" className="size-5 shrink-0 fill-none stroke-ink stroke-[1.5]">
                  <path d="M14 3H6a1 1 0 0 0-1 1v16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V8l-5-5Zm0 0v5h5" strokeLinejoin="round" />
                </svg>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-ink">{item.kind === "file" ? item.fileName : item.url}</p>
                  {item.kind === "file" && <p className="text-xs text-helper">{copy.fileDetails(fileSize(item.sizeBytes))}</p>}
                </div>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void remove(item)}
                  className="min-h-11 shrink-0 px-2 text-sm font-medium text-blue underline underline-offset-4 disabled:opacity-50"
                >
                  {copy.remove}
                  <span className="sr-only"> {item.kind === "file" ? item.fileName : item.url}</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
