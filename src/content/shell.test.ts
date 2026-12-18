import { describe, expect, it } from "vitest";
import form from "../../docs/form-content.json";
import { shell } from "./shell";

/** Every string in a value, functions called with sample arguments. */
function strings(value: unknown): string[] {
  if (typeof value === "string") return [value];
  if (typeof value === "function") return strings(value("Sample", "Sample", "Sample"));
  if (Array.isArray(value)) return value.flatMap(strings);
  if (value && typeof value === "object") return Object.values(value).flatMap(strings);
  return [];
}

describe("shell copy (decisions 52, 53, 56, 58)", () => {
  it("shows no [TBC] text", () => {
    const tbc = strings(shell).filter((s) => s.includes("[TBC"));
    expect(tbc).toEqual([]);
    const next = shell.submitted.next({ closing: null, listed: null, summit: null });
    expect(strings(next).filter((s) => s.includes("[TBC") || s.includes("null"))).toEqual([]);
  });

  it("takes notices and messages from uiText", () => {
    const ui = form.uiText;
    expect(shell.notSaved).toBe(ui.saving.notSaved);
    expect(shell.saved.title).toBe(ui.saving.saveLaterTitle);
    expect(shell.saved.body).toEqual(ui.saving.saveLaterBody);
    expect(shell.expired).toEqual({ message: ui.expired.message, startNew: ui.expired.button });
    expect(shell.review.submitting).toBe(ui.submit.submitting);
    expect(shell.review.submitError).toBe(ui.submit.error);
    expect(shell.review.untouched).toBe(ui.review.untouchedCategory);
    expect(shell.review.failed).toBe(form.errorMessages.submit_failed);
    expect(shell.submitted.downloadNow).toBe(ui.confirmation.downloadNotice);
    expect(shell.submitted.preparingPdf).toBe(ui.confirmation.preparingPdf);
    expect(shell.submitted.pdfFailed).toBe(ui.confirmation.pdfError);
    expect(shell.submitted.reportMissing).toBe(ui.confirmation.reportError);
    expect(shell.submitted.reopened).toBe(ui.confirmation.reopened);
    expect(shell.tagline).toBe("");
    expect(shell.requiredNote).toBe(form.config.requiredMarker.note);
  });

  it("the saved message has no closing-date line (decision 53)", () => {
    expect(strings(shell.saved.body).some((s) => /close|\{closingDate\}/i.test(s))).toBe(false);
  });

  it("leaves out the contact email and unset dates instead of showing [TBC]", () => {
    if (form.config.contactEmail.startsWith("[TBC")) expect(shell.help.email).toBeNull();
    const next = shell.submitted.next({ closing: null, listed: "8 March 2027", summit: null });
    expect(next.map((n) => n.title)).toEqual([
      "Calls close",
      "Two reviewers score each category you entered",
      "The list is announced on 8 March 2027",
      "Champions are named at the Alitheia Gender Smart Business Summit",
    ]);
  });
});
