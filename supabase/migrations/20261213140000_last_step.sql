-- =============================================================================
-- UK Gender Smart 100: where the applicant left off (PRD 5.7) [DECIDED 2026-12-13]
--
--   * last_step is the step the applicant last saved: 1 to 10 are the form
--     steps, 11 is Review. A new draft starts at 1.
--   * Next saves it with the answers. Start application opens the draft there.
--   * Category sub-steps are not recorded (yet): a category reopens at its
--     first sub-step.
-- =============================================================================

alter table public.applications
  add column last_step smallint not null default 1
    constraint applications_last_step_range check (last_step between 1 and 11);

comment on column public.applications.last_step is
  'Step the applicant last saved: 1 to 10, 11 = Review. Start application opens the draft here.';

-- Applicants may change it on their own draft only: the existing
-- "applicants update own draft" policy already limits updates to drafts.
grant update (last_step) on public.applications to authenticated;
