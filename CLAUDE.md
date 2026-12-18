# Alitheia UK Gender Smart 100 platform

One Next.js (App Router, TypeScript) app on Supabase (Postgres, Auth, Storage).
Three surfaces share one codebase and one database (URLs per PRD 9.5.1):

- `/apply` public landing page (the only indexed application page)
- `/apply/...` applicant portal: application steps and the confirmation page
  with the Gender Spectrum report (`noindex`)
- `/review/*` and `/admin/*` reviewer dashboard (later phase; design for it now)

`/` is a temporary (302) redirect to `/apply` until the phase 2 website takes
over `/`. `/apply` never moves.

## Sources of truth, in order

1. `docs/form-content.json`: exact wording, options, field IDs, validation rules.
   Never reword questions, options or helper text. If wording must change, stop
   and tell me; the JSON is updated first.
   `docs/report-content.json` has the same status for the Gender Spectrum
   report: all report text and the report's rules live there. Never reword
   or restate them in code; the JSON is updated first.
2. `docs/applicant-portal-prd.md`: behaviour, data model, decisions log, open
   questions. Read the relevant section before building a feature.
3. The design prototype linked in the PRD: visual reference only. Its sample
   data and "Prototype only" controls must not ship. Where it differs from a
   PRD decision (e.g. button labels), the PRD wins. Screenshots are in
   `docs/design/`.

## Undecided items

Anything marked OPEN, ASSUMPTION or TBC in the docs is undecided. Ask before
building on it, or state the assumption in your plan. Never invent copy, dates,
colours, logo variants, emails or URLs: use `[TBC]`.

When a decision is made during a session, say so explicitly so I can add it to
the PRD decisions log.

## Hard rules

- Every validation rule is enforced on the server as well as the client. Zod
  schemas are generated from `docs/form-content.json` and shared by both.
  Database constraints and triggers are the last line of defence.
- Access control lives in Postgres row-level security, not in routes or UI.
  Every new table gets RLS enabled and explicit policies in the same migration.
- Part E (Capital Pathways Programme) is restricted: reviewers must never be
  able to read it. It lives in its own table with its own policies.
- Store option `value` codes, never labels.
- Applications are locked after submission. Status changes only through the
  submit database function, never a direct UPDATE from the client. The submit
  function checks every rule, records the declaration timestamp, calculates
  and stores the spectrum, and returns everything the confirmation page and
  report need.
- No confirmation email and no reference number (PRD 4.3). The confirmation
  page is the applicant's record: answers (read-only), the Gender Spectrum
  report with Download PDF, and "What happens next". It is built only from
  the submit response, because the application is detached on submit and
  cannot be fetched again. It cannot be reopened; it is `noindex` with
  `Cache-Control: no-store`.
- Gender Spectrum report (PRD 4.4): text and display rules come from
  `docs/report-content.json`. The spectrum is calculated once by the submit
  function and stored; the report and the reviewer dashboard read the stored
  result and never recalculate. The PDF is generated in the browser. Spectrum
  labels are never shown while the applicant is answering.
- Evidence limits (per category: 1 to 3 items, 10 MB of files, links count as
  items but 0 bytes) are enforced by the `enforce_evidence_limits` trigger.
  Don't bypass or duplicate it with a different rule.
- Save and resume: an anonymous Supabase user is created silently when the
  applicant clicks Start application (never on the landing page). Next saves
  silently. A failed save must never block the applicant: keep answers on the
  page, retry, show a small "Not saved yet" notice. Drafts idle for 48 hours
  are deleted by the daily job (`/api/cron/cleanup-drafts`). On submit the
  application is detached and the anonymous user deleted (database triggers).
- `programme_settings.save_later_enabled` switches off "Save and continue
  later". When off: hide the button and start a fresh application instead of
  resuming a draft. Nothing else changes. Always read it; never hard-code it.
- If anonymous sign-in fails, Start application shows a
  "temporarily unavailable" message [TBC wording], never a crash.
- Personal data: private storage buckets, signed URLs, least privilege. The
  service-role client (`src/lib/supabase/admin.ts`) is server-only and used
  only where the user client cannot do the job. Never log answers or contact
  details.
- No secrets in code. Use `.env.local` (git-ignored) and `.env.example` with
  empty values.
- Config (programme name, list size, dates, contact email, limits) comes from
  config, never hard-coded. A date that is not set is shown as [TBC] or left
  out (the days-left counter and "Closes" line are hidden), never invented.
- Accessibility target is WCAG 2.2 AA (PRD 9.1). Gold #BB9438 is never used
  for text.

## Database

- Schema changes only as new files in `supabase/migrations/`. Never edit a
  migration that has already been applied.
- Views use `with (security_invoker = true)` so RLS still applies.
- Regenerate types after each migration, from Git Bash (not Windows
  PowerShell, whose `>` writes UTF-16 and breaks ESLint):
  `supabase gen types typescript --local > src/lib/supabase/types.ts`

## Commands

- `npm run dev`: start Next.js
- `supabase start` / `supabase db reset`: local database (needs Docker)
- `npm test`: unit tests (Vitest). Every validation rule gets a test.

## Working style

- Plan before editing for anything touching more than one file.
- Small, reviewable changes. One feature or rule per change.
- Explain setup steps and their trade-offs before running them.
- When all checks pass, commit with a clear message and push application-portal. Never commit .env files or secrets.
