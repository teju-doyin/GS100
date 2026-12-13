-- =============================================================================
-- UK Gender Smart 100: one draft per applicant [DECIDED 2026-12-13]
--
--   * Each applicant (anonymous Supabase user) has at most one draft.
--     Submitted applications have no owner (detached on submit), so this
--     only ever constrains drafts.
--   * Start application calls public.start_application(): it creates the
--     draft, or returns the existing one if there already is one (e.g.
--     Start application clicked twice, or two tabs). It never fails because
--     a draft exists.
--   * When save_later_enabled is off, "start fresh" (PRD step 5) means the
--     app signs out and creates a new anonymous session, which then gets its
--     own draft. It never creates a second draft for the same user. The old
--     session's draft is left to the 48-hour clean-up.
-- =============================================================================

-- A draft always has an owner (applications_draft_has_owner), so owner_id is
-- never null here.
create unique index applications_one_draft_per_owner
  on public.applications (owner_id)
  where status = 'draft';

-- -----------------------------------------------------------------------------
-- Start application: create the applicant's draft, or return the existing one.
-- SECURITY INVOKER: runs with the applicant's own rights, so RLS and the
-- column grants apply exactly as for a direct insert.
-- ON CONFLICT DO NOTHING also covers two clicks arriving at the same moment:
-- the second insert waits for the first, then does nothing, and the select
-- (a new statement, so a new snapshot) finds the committed draft.
-- -----------------------------------------------------------------------------
create or replace function public.start_application()
returns uuid
language plpgsql security invoker set search_path = '' as $$
declare
  v_id uuid;
begin
  if auth.uid() is null then
    raise exception 'Start application needs a session.' using errcode = '42501';
  end if;

  insert into public.applications default values
  on conflict (owner_id) where status = 'draft' do nothing
  returning id into v_id;

  if v_id is null then
    select a.id into v_id
      from public.applications a
     where a.owner_id = auth.uid() and a.status = 'draft';
  end if;

  return v_id;
end;
$$;

revoke execute on function public.start_application() from public, anon;
grant execute on function public.start_application() to authenticated;
