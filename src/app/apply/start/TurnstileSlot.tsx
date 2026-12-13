"use client";

/**
 * =============================================================================
 * CLOUDFLARE TURNSTILE GOES HERE. Keys come later; see src/lib/turnstile.ts.
 * =============================================================================
 * Renders nothing until NEXT_PUBLIC_TURNSTILE_SITE_KEY is set. When it is:
 * load https://challenges.cloudflare.com/turnstile/v0/api.js, render the
 * invisible widget inside the form (it adds the hidden "cf-turnstile-response"
 * field) and call onReady() from its callback so the form submits only once a
 * token exists. Until then StartForm submits straight away.
 */
import { turnstileSiteKey } from "@/lib/turnstile";

export const turnstileEnabled = turnstileSiteKey !== null;

// eslint-disable-next-line @typescript-eslint/no-unused-vars -- TURNSTILE: onReady is wired when the widget is built.
export function TurnstileSlot(_props: { onReady: () => void }) {
  if (!turnstileEnabled) return null;
  // TURNSTILE: widget not built yet. With a site key set but no widget,
  // StartForm waits for onReady and the applicant can press the button.
  return null;
}
