-- =============================================================================
-- UK Gender Smart 100: step progress for the side panel (PRD 4.2, 5.1)
-- [DECIDED 2026-12-13]
--
--   * visited_steps: steps the applicant has been on and left (any way:
--     Next, Back, the side panel, Save and continue later).
--     Complete = visited and the step's answers pass its rules.
--   * attention_steps: steps where the applicant pressed Next while the step
--     had errors (and, later, steps with errors at a submit attempt).
--     Needs attention = in attention_steps and still has errors. Opening a
--     step from the side panel and leaving it never adds it here.
--     A step leaves the list when Next passes on it.
--   * Both hold step numbers 1 to 11 and survive Save and continue later.
-- =============================================================================

alter table public.applications
  add column visited_steps smallint[] not null default '{}'
    constraint applications_visited_steps_range
    check (visited_steps <@ '{1,2,3,4,5,6,7,8,9,10,11}'::smallint[]),
  add column attention_steps smallint[] not null default '{}'
    constraint applications_attention_steps_range
    check (attention_steps <@ '{1,2,3,4,5,6,7,8,9,10,11}'::smallint[]);

comment on column public.applications.visited_steps is
  'Steps (1-11) the applicant has visited and left. Complete = visited and valid.';
comment on column public.applications.attention_steps is
  'Steps (1-11) where Next was pressed with errors, or with errors at a submit attempt.';

-- Applicants may change them on their own draft only (existing draft-only
-- update policy).
grant update (visited_steps, attention_steps) on public.applications to authenticated;
