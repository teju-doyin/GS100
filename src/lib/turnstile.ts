/**
 * =============================================================================
 * CLOUDFLARE TURNSTILE: PLACEHOLDER (PRD 5.7, abuse protection). Keys come later.
 * =============================================================================
 * Turnstile is verified by Supabase Auth itself: signInAnonymously() passes
 * the token as captchaToken, and Supabase checks it with Cloudflare. So there
 * is no verification code of our own.
 *
 * To switch it on:
 *   1. Set NEXT_PUBLIC_TURNSTILE_SITE_KEY (Vercel env and .env.local).
 *   2. Render the widget in src/app/apply/start/TurnstileSlot.tsx.
 *   3. Supabase dashboard > Authentication > Bot and abuse protection:
 *      enable CAPTCHA, provider Turnstile, paste the secret key. Locally:
 *      the "captcha" block in supabase/config.jsonc.
 * Until step 3, Supabase ignores the token. After step 3, sign-in fails
 * without a valid token, so do 1 and 2 first.
 * =============================================================================
 */

/** Form field the Turnstile widget fills in automatically inside a <form>. */
export const TURNSTILE_FIELD = "cf-turnstile-response";

/** null until the keys are set. */
export const turnstileSiteKey: string | null = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY?.trim() || null;
