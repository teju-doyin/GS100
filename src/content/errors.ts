/**
 * Inline error messages, one per validation error code (PRD 5.3).
 *
 * form-content.json holds no error wording, so every message is [TBC] until
 * it is written. The prototype's per-field messages are not approved copy
 * and are not used. When wording is agreed, it replaces the [TBC] here, per
 * code (or the JSON gains error copy and this reads it).
 */
import { ERROR_CODES, type ErrorCode } from "@/lib/validation";

export const errorMessages = Object.fromEntries(
  ERROR_CODES.map((code) => [code, `[TBC: error message for “${code}”]`]),
) as Record<ErrorCode, string>;

export function errorMessage(code: ErrorCode | undefined): string | null {
  return code ? errorMessages[code] : null;
}
