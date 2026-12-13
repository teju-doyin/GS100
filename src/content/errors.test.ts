import { describe, expect, it } from "vitest";
import { ERROR_CODES } from "@/lib/validation";
import { errorMessage, errorMessages } from "./errors";

describe("error messages (PRD 5.3)", () => {
  it("every error code has a message, and each is [TBC] until the wording is written", () => {
    for (const code of ERROR_CODES) {
      expect(errorMessages[code]).toMatch(/^\[TBC: .*\]$/);
      expect(errorMessages[code]).toContain(code);
    }
  });

  it("no message when there is no error", () => {
    expect(errorMessage(undefined)).toBeNull();
    expect(errorMessage("required")).toBe(errorMessages.required);
  });
});
