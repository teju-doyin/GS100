-- =============================================================================
-- UK Gender Smart 100: evidence limits (PRD 5.6, 7)
--
-- Enforces in the database, whatever the UI does:
--   * at most 3 evidence items per category (files and links both count)
--   * at most 10 MB of files per category (links count as 0 bytes)
--   * links must start with http:// or https://
--   * evidence can only change while the application is a draft
--   * a file's size and type come from Supabase Storage, not from the client
--
-- The "at least 1 item per entered category" rule is a submission rule. It is
-- checked by the submit function (next migration), not here, because a draft
-- is allowed to have no evidence yet.
--
-- Assumes applicants sign in with Supabase Auth (magic link or anonymous
-- sign-in; save-and-resume is still OPEN). Either way auth.uid() identifies
-- the applicant, so these policies hold for both.
--
-- Not covered here (later migrations): Part A to E answer columns,
-- application_categories, the Part E table, reviewer/admin roles and policies,
-- submit function.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Settings: limits live in one row, not in code (PRD 9.4).
-- Keep these values in step with config.evidence in docs/form-content.json.
-- -----------------------------------------------------------------------------
create table public.programme_settings (
  id                          boolean primary key default true check (id),  -- single row
  evidence_max_items          int    not null default 3        check (evidence_max_items > 0),
  evidence_max_total_bytes    bigint not null default 10485760 check (evidence_max_total_bytes > 0),
  -- [DECIDED 2026-12-08] PDF only. The storage bucket below mirrors this.
  evidence_allowed_mime_types text[] not null default array['application/pdf']
);
insert into public.programme_settings (id) values (true);

alter table public.programme_settings enable row level security;
create policy "settings readable by signed-in users"
  on public.programme_settings for select to authenticated using (true);
grant select on public.programme_settings to authenticated;

-- -----------------------------------------------------------------------------
-- Types
-- -----------------------------------------------------------------------------
create type public.category_code      as enum ('C1', 'C2', 'C3', 'C4', 'C5');
create type public.application_status as enum ('draft', 'submitted');
-- More statuses (e.g. in_review) can be added later with ALTER TYPE ... ADD VALUE.
create type public.evidence_kind      as enum ('file', 'link');

-- -----------------------------------------------------------------------------
-- Applications: skeleton only. Answer columns come in the next migration.
-- -----------------------------------------------------------------------------
create table public.applications (
  id           uuid primary key default gen_random_uuid(),
  -- RESTRICT, not CASCADE: deleting an (anonymous) user must never silently
  -- delete a submitted application. Clean-up deletes stale drafts first.
  owner_id     uuid not null default auth.uid() references auth.users (id) on delete restrict,
  status       public.application_status not null default 'draft',
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  submitted_at timestamptz
);
create index applications_owner_idx on public.applications (owner_id);

alter table public.applications enable row level security;

create policy "applicants read own applications"
  on public.applications for select to authenticated
  using (owner_id = auth.uid());

create policy "applicants create own draft"
  on public.applications for insert to authenticated
  with check (owner_id = auth.uid() and status = 'draft' and submitted_at is null);

-- No UPDATE grant on purpose: status and submitted_at may only change through
-- the submit function. Answer columns get column-level UPDATE grants later.
grant select, insert on public.applications to authenticated;

-- -----------------------------------------------------------------------------
-- Evidence items
-- -----------------------------------------------------------------------------
create table public.evidence_items (
  id             uuid primary key default gen_random_uuid(),
  application_id uuid not null references public.applications (id) on delete cascade,
  category       public.category_code not null,
  kind           public.evidence_kind not null,
  -- file fields
  file_name      text,
  storage_path   text unique,  -- '{application_id}/{category}/{uuid}', bucket 'evidence'
  size_bytes     bigint not null default 0 check (size_bytes >= 0),
  mime_type      text,
  -- link field
  url            text,
  created_at     timestamptz not null default now(),

  constraint evidence_file_shape check (
    kind <> 'file' or (
      storage_path is not null and file_name is not null
      and length(btrim(file_name)) between 1 and 255
      and url is null
    )
  ),
  constraint evidence_link_shape check (
    kind <> 'link' or (
      url is not null and url ~* '^https?://[^[:space:]]+$' and length(url) <= 2048
      and size_bytes = 0
      and storage_path is null and file_name is null and mime_type is null
    )
  )
);
create index evidence_items_app_cat_idx on public.evidence_items (application_id, category);

-- -----------------------------------------------------------------------------
-- Limit enforcement
-- SECURITY DEFINER so it can read storage.objects for the real file size.
-- -----------------------------------------------------------------------------
create or replace function public.enforce_evidence_limits()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_status      public.application_status;
  v_settings    public.programme_settings;
  v_count       int;
  v_bytes       bigint;
  v_obj_size    bigint;
  v_obj_mime    text;
begin
  -- Lock the parent application row. This serialises concurrent evidence
  -- changes for the same application, so two parallel uploads cannot both
  -- squeeze under the limit.
  select a.status into v_status
  from public.applications a
  where a.id = new.application_id
  for update;

  if v_status is null then
    raise exception 'Application not found.' using errcode = 'P0002';
  end if;
  if v_status <> 'draft' then
    raise exception 'Evidence cannot be changed after the application is submitted.'
      using errcode = 'P0001', hint = 'application_locked';
  end if;

  select * into v_settings from public.programme_settings where id;

  if new.kind = 'file' then
    -- Path must sit under this application and category.
    if new.storage_path !~ ('^' || new.application_id::text || '/' || new.category::text
                            || '/[A-Za-z0-9_-]+(\.[A-Za-z0-9]{1,10})?$') then
      raise exception 'Evidence file path does not match its application and category.'
        using errcode = 'P0001', hint = 'evidence_bad_path';
    end if;

    -- Trust Storage, not the client, for size and type.
    select (o.metadata ->> 'size')::bigint, o.metadata ->> 'mimetype'
      into v_obj_size, v_obj_mime
    from storage.objects o
    where o.bucket_id = 'evidence' and o.name = new.storage_path;

    if v_obj_size is null then
      raise exception 'The uploaded file was not found. Upload it again.'
        using errcode = 'P0001', hint = 'evidence_file_missing';
    end if;

    new.size_bytes := v_obj_size;
    new.mime_type  := v_obj_mime;

    if v_obj_mime is null or not (v_obj_mime = any (v_settings.evidence_allowed_mime_types)) then
      raise exception 'Only PDF files are accepted.'
        using errcode = 'P0001', hint = 'evidence_bad_type';
    end if;
  else
    new.size_bytes := 0;
  end if;

  -- Count and total for this category, excluding this row on update.
  select count(*), coalesce(sum(e.size_bytes), 0)
    into v_count, v_bytes
  from public.evidence_items e
  where e.application_id = new.application_id
    and e.category = new.category
    and e.id <> new.id;

  if v_count + 1 > v_settings.evidence_max_items then
    raise exception 'You have attached the maximum of % items. Remove one to add another.',
      v_settings.evidence_max_items
      using errcode = 'P0001', hint = 'evidence_max_items';
  end if;

  if v_bytes + new.size_bytes > v_settings.evidence_max_total_bytes then
    raise exception '% would take this category over the % MB limit.',
      coalesce(new.file_name, 'This file'),
      round(v_settings.evidence_max_total_bytes / 1048576.0)
      using errcode = 'P0001', hint = 'evidence_max_bytes';
  end if;

  return new;
end;
$$;

create trigger evidence_items_limits
  before insert or update on public.evidence_items
  for each row execute function public.enforce_evidence_limits();

-- Deleting evidence is also a change: only allowed on drafts.
create or replace function public.prevent_evidence_delete_after_submit()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if exists (
    select 1 from public.applications a
    where a.id = old.application_id and a.status <> 'draft'
  ) then
    raise exception 'Evidence cannot be changed after the application is submitted.'
      using errcode = 'P0001', hint = 'application_locked';
  end if;
  return old;
end;
$$;

create trigger evidence_items_no_delete_after_submit
  before delete on public.evidence_items
  for each row execute function public.prevent_evidence_delete_after_submit();

-- Trigger functions should not be callable directly.
revoke execute on function public.enforce_evidence_limits() from public, anon, authenticated;
revoke execute on function public.prevent_evidence_delete_after_submit() from public, anon, authenticated;

-- -----------------------------------------------------------------------------
-- RLS for evidence_items (applicant side only; reviewer access comes later)
-- -----------------------------------------------------------------------------
alter table public.evidence_items enable row level security;

create policy "applicants read own evidence"
  on public.evidence_items for select to authenticated
  using (exists (
    select 1 from public.applications a
    where a.id = evidence_items.application_id and a.owner_id = auth.uid()
  ));

create policy "applicants add evidence to own draft"
  on public.evidence_items for insert to authenticated
  with check (exists (
    select 1 from public.applications a
    where a.id = evidence_items.application_id
      and a.owner_id = auth.uid()
      and a.status = 'draft'
  ));

create policy "applicants remove evidence from own draft"
  on public.evidence_items for delete to authenticated
  using (exists (
    select 1 from public.applications a
    where a.id = evidence_items.application_id
      and a.owner_id = auth.uid()
      and a.status = 'draft'
  ));

-- No UPDATE: to replace an item, remove it and add a new one.
grant select, insert, delete on public.evidence_items to authenticated;

-- -----------------------------------------------------------------------------
-- Usage per category, for the gauge and the submit check.
-- security_invoker so RLS applies to whoever queries it.
-- -----------------------------------------------------------------------------
create view public.evidence_usage
with (security_invoker = true) as
select
  e.application_id,
  e.category,
  count(*)::int          as item_count,
  sum(e.size_bytes)::bigint as total_bytes
from public.evidence_items e
group by e.application_id, e.category;

grant select on public.evidence_usage to authenticated;

-- -----------------------------------------------------------------------------
-- Storage: private bucket.
-- file_size_limit = 10 MB because no single file can exceed the category total.
-- [OPEN] a smaller per-file limit (PRD open question 10).
-- allowed_mime_types: PDF only [DECIDED 2026-12-08]. This checks the declared
-- type; the server action also checks the file really starts with %PDF-.
--
-- No storage.objects policies for applicants on purpose: uploads go through
-- signed upload URLs that the server issues only after checking the quota,
-- and downloads go through short-lived signed URLs. Applicants never get
-- direct read, write or delete on the bucket.
-- -----------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('evidence', 'evidence', false, 10485760, array['application/pdf'])
on conflict (id) do update
  set public = false,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;
