-- =============================================================================
-- UK Gender Smart 100: save and resume (Design 1) [DECIDED 2026-12-08]
--
--   * An anonymous Supabase user is created when the applicant clicks
--     Start application. The applicant never sees a sign-in.
--   * Next saves answers silently. "Save and continue later" shows how to
--     come back (same device and browser).
--   * Drafts with no activity for 48 hours are deleted daily, with their
--     files and their anonymous user.
--   * On submit the application is kept, detached from the anonymous user,
--     and that anonymous user is deleted.
--   * save_later_enabled switches off "Save and continue later" without
--     breaking the form (the app hides the button and does not resume drafts).
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Settings
-- -----------------------------------------------------------------------------
alter table public.programme_settings
  add column save_later_enabled    boolean not null default true,
  add column draft_retention_hours int     not null default 48
    check (draft_retention_hours between 1 and 24 * 90);

-- The landing page and Start application read these before any session exists.
-- Nothing in this table is sensitive.
create policy "settings readable by visitors"
  on public.programme_settings for select to anon using (true);
grant select on public.programme_settings to anon;

-- -----------------------------------------------------------------------------
-- Ownership: a draft always has an owner; a submitted application has none.
-- -----------------------------------------------------------------------------
alter table public.applications alter column owner_id drop not null;
alter table public.applications
  add constraint applications_draft_has_owner
  check (status <> 'draft' or owner_id is not null);

-- -----------------------------------------------------------------------------
-- Last activity = applications.updated_at
-- Touched by any update to the application and by any evidence change.
-- -----------------------------------------------------------------------------
create or replace function public.touch_updated_at()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create trigger applications_touch_updated_at
  before update on public.applications
  for each row execute function public.touch_updated_at();

create or replace function public.touch_application_from_evidence()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  update public.applications
     set updated_at = now()
   where id = coalesce(new.application_id, old.application_id)
     and status = 'draft';
  return null;
end;
$$;

create trigger evidence_items_touch_application
  after insert or delete on public.evidence_items
  for each row execute function public.touch_application_from_evidence();

-- -----------------------------------------------------------------------------
-- On submit: detach the application and delete the anonymous user.
-- Works however the submit is carried out (the submit function comes later).
-- -----------------------------------------------------------------------------
create or replace function public.release_owner_on_submit()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if old.status = 'draft' and new.status = 'submitted' then
    new.submitted_at := coalesce(new.submitted_at, now());
    new.owner_id := null;
  end if;
  return new;
end;
$$;

create trigger applications_release_owner
  before update of status on public.applications
  for each row execute function public.release_owner_on_submit();

create or replace function public.delete_anonymous_owner_after_submit()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if old.status = 'draft' and new.status = 'submitted' and old.owner_id is not null then
    -- Only anonymous users, and only if they own nothing else.
    delete from auth.users u
     where u.id = old.owner_id
       and u.is_anonymous
       and not exists (select 1 from public.applications a where a.owner_id = u.id);
  end if;
  return null;
end;
$$;

create trigger applications_delete_anonymous_owner
  after update of status on public.applications
  for each row execute function public.delete_anonymous_owner_after_submit();

-- -----------------------------------------------------------------------------
-- Files waiting to be removed from Storage.
-- Files must be deleted through the Storage API, not SQL, so the database
-- queues the paths and the daily job removes them, then clears the queue.
-- Service role only: no policies, no grants to anon/authenticated.
-- -----------------------------------------------------------------------------
create table public.storage_purge_queue (
  storage_path text primary key,
  queued_at    timestamptz not null default now()
);
alter table public.storage_purge_queue enable row level security;
grant select, delete on public.storage_purge_queue to service_role;

-- -----------------------------------------------------------------------------
-- Daily clean-up. Called once a day by the scheduled job (service role).
-- -----------------------------------------------------------------------------
create or replace function public.run_draft_cleanup()
returns table (drafts_deleted int, users_deleted int, files_queued int)
language plpgsql security definer set search_path = '' as $$
declare
  v_cutoff  timestamptz;
  v_drafts  int := 0;
  v_users   int := 0;
  v_files   int := 0;
  v_n       int;
begin
  select now() - make_interval(hours => s.draft_retention_hours)
    into v_cutoff
  from public.programme_settings s where s.id;

  -- 1. Stale drafts. SKIP LOCKED: never touch a draft being saved right now.
  create temporary table _stale on commit drop as
    select a.id
    from public.applications a
    where a.status = 'draft' and a.updated_at < v_cutoff
    for update skip locked;

  -- 2. Queue their files, then delete the drafts (evidence rows cascade).
  insert into public.storage_purge_queue (storage_path)
    select e.storage_path
    from public.evidence_items e
    join _stale s on s.id = e.application_id
    where e.kind = 'file'
  on conflict do nothing;
  get diagnostics v_n = row_count;
  v_files := v_files + v_n;

  delete from public.applications a using _stale s where a.id = s.id;
  get diagnostics v_drafts = row_count;

  -- 3. Uploaded files never registered (e.g. tab closed mid-upload).
  --    24-hour grace so in-progress uploads are not touched.
  insert into public.storage_purge_queue (storage_path)
    select o.name
    from storage.objects o
    where o.bucket_id = 'evidence'
      and o.created_at < now() - interval '24 hours'
      and not exists (select 1 from public.evidence_items e where e.storage_path = o.name)
  on conflict do nothing;
  get diagnostics v_n = row_count;
  v_files := v_files + v_n;

  -- 4. Anonymous users older than the retention period who own nothing
  --    (their draft was just deleted, or they never saved anything).
  delete from auth.users u
   where u.is_anonymous
     and u.created_at < v_cutoff
     and not exists (select 1 from public.applications a where a.owner_id = u.id);
  get diagnostics v_users = row_count;

  return query select v_drafts, v_users, v_files;
end;
$$;

revoke execute on function public.run_draft_cleanup() from public, anon, authenticated;
grant execute on function public.run_draft_cleanup() to service_role;

revoke execute on function public.touch_updated_at()                       from public, anon, authenticated;
revoke execute on function public.touch_application_from_evidence()        from public, anon, authenticated;
revoke execute on function public.release_owner_on_submit()                from public, anon, authenticated;
revoke execute on function public.delete_anonymous_owner_after_submit()    from public, anon, authenticated;
