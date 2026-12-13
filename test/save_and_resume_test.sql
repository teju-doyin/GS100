-- Tests for 20261208130000_save_and_resume.sql. Prints PASS/FAIL lines.
\set ON_ERROR_STOP on

create or replace function pg_temp.check(ok boolean, label text) returns void language plpgsql as $$
begin raise notice '%  %', case when ok then 'PASS' else 'FAIL' end, label; end $$;

-- Fixtures. Inserted with triggers off so we can back-date activity.
set session_replication_role = replica;
insert into auth.users (id, email, is_anonymous, created_at) values
  ('a0000000-0000-0000-0000-000000000001', null, true,  now() - interval '5 days'),  -- stale draft owner
  ('a0000000-0000-0000-0000-000000000002', null, true,  now() - interval '5 days'),  -- active draft owner
  ('a0000000-0000-0000-0000-000000000003', null, true,  now() - interval '1 hour'),  -- will submit
  ('a0000000-0000-0000-0000-000000000004', null, true,  now() - interval '3 days'),  -- never saved, old
  ('a0000000-0000-0000-0000-000000000005', null, true,  now() - interval '1 hour'),  -- never saved, new
  ('a0000000-0000-0000-0000-000000000006', 'x@example.com', false, now() - interval '9 days'); -- permanent user

insert into public.applications (id, owner_id, status, updated_at) values
  ('d0000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000001', 'draft', now() - interval '49 hours'),
  ('d0000000-0000-0000-0000-000000000002', 'a0000000-0000-0000-0000-000000000002', 'draft', now() - interval '47 hours'),
  ('d0000000-0000-0000-0000-000000000003', 'a0000000-0000-0000-0000-000000000003', 'draft', now()),
  ('d0000000-0000-0000-0000-000000000006', 'a0000000-0000-0000-0000-000000000006', 'draft', now());

insert into storage.objects (bucket_id, name, metadata, created_at) values
  ('evidence', 'd0000000-0000-0000-0000-000000000001/C1/old.pdf', '{"size": 1000, "mimetype": "application/pdf"}', now() - interval '3 days'),
  ('evidence', 'd0000000-0000-0000-0000-000000000003/C1/new.pdf', '{"size": 1000, "mimetype": "application/pdf"}', now()),
  ('evidence', 'd0000000-0000-0000-0000-000000000002/C2/orphan.pdf', '{"size": 1000, "mimetype": "application/pdf"}', now() - interval '2 days'),
  ('evidence', 'd0000000-0000-0000-0000-000000000002/C2/uploading.pdf', '{"size": 1000, "mimetype": "application/pdf"}', now() - interval '1 hour');

insert into public.evidence_items (application_id, category, kind, file_name, storage_path, size_bytes) values
  ('d0000000-0000-0000-0000-000000000001', 'C1', 'file', 'old.pdf', 'd0000000-0000-0000-0000-000000000001/C1/old.pdf', 1000);
set session_replication_role = origin;

-- 1. Settings visible before any session exists
do $$ declare v boolean; begin
  set local role anon;
  select save_later_enabled into v from public.programme_settings;
  reset role;
  perform pg_temp.check(v is true, 'visitors can read save_later_enabled (default on)');
end $$;

-- 2. A draft must have an owner
do $$ begin
  insert into public.applications (owner_id, status) values (null, 'draft');
  perform pg_temp.check(false, 'draft without owner refused');
exception when check_violation then
  perform pg_temp.check(true, 'draft without owner refused');
end $$;

-- 3. Evidence change counts as activity
do $$ declare before_ts timestamptz; after_ts timestamptz; begin
  update public.applications set updated_at = now() - interval '10 hours'
   where id = 'd0000000-0000-0000-0000-000000000003';
  -- the touch trigger overrides explicit values, so back-date with triggers off
  set local session_replication_role = replica;
  update public.applications set updated_at = now() - interval '10 hours'
   where id = 'd0000000-0000-0000-0000-000000000003';
  set local session_replication_role = origin;
  select updated_at into before_ts from public.applications where id = 'd0000000-0000-0000-0000-000000000003';
  perform set_config('request.jwt.claim.sub', 'a0000000-0000-0000-0000-000000000003', true);
  set local role authenticated;
  insert into public.evidence_items (application_id, category, kind, url)
    values ('d0000000-0000-0000-0000-000000000003', 'C1', 'link', 'https://example.com');
  reset role;
  select updated_at into after_ts from public.applications where id = 'd0000000-0000-0000-0000-000000000003';
  perform pg_temp.check(after_ts > before_ts + interval '9 hours', 'adding evidence updates last activity');
end $$;

-- 4. Applicant cannot run the clean-up
do $$ begin
  set local role authenticated;
  perform public.run_draft_cleanup();
  reset role;
  perform pg_temp.check(false, 'applicant cannot run clean-up');
exception when insufficient_privilege then
  reset role;
  perform pg_temp.check(true, 'applicant cannot run clean-up');
end $$;

-- 5. Submit: detach and delete the anonymous owner
update public.applications set status = 'submitted' where id = 'd0000000-0000-0000-0000-000000000003';
select pg_temp.check(owner_id is null and submitted_at is not null, 'submit clears owner and sets submitted_at')
  from public.applications where id = 'd0000000-0000-0000-0000-000000000003';
select pg_temp.check(not exists (select 1 from auth.users where id = 'a0000000-0000-0000-0000-000000000003'),
  'anonymous user deleted on submit');
select pg_temp.check(exists (select 1 from public.evidence_items where application_id = 'd0000000-0000-0000-0000-000000000003'),
  'submitted application keeps its evidence');

-- 6. Submit by a permanent (non-anonymous) user keeps that user
update public.applications set status = 'submitted' where id = 'd0000000-0000-0000-0000-000000000006';
select pg_temp.check(exists (select 1 from auth.users where id = 'a0000000-0000-0000-0000-000000000006'),
  'permanent user not deleted on submit');

-- 7. Daily clean-up
do $$ declare r record; begin
  set local role service_role;
  select * into r from public.run_draft_cleanup();
  reset role;
  raise notice 'INFO  cleanup: % drafts, % users, % files queued', r.drafts_deleted, r.users_deleted, r.files_queued;
end $$;

select pg_temp.check(not exists (select 1 from public.applications where id = 'd0000000-0000-0000-0000-000000000001'),
  'draft idle 49h deleted');
select pg_temp.check(exists (select 1 from public.applications where id = 'd0000000-0000-0000-0000-000000000002'),
  'draft idle 47h kept');
select pg_temp.check(exists (select 1 from public.applications where id = 'd0000000-0000-0000-0000-000000000003'),
  'submitted application kept');
select pg_temp.check(not exists (select 1 from auth.users where id = 'a0000000-0000-0000-0000-000000000001'),
  'owner of deleted draft deleted');
select pg_temp.check(exists (select 1 from auth.users where id = 'a0000000-0000-0000-0000-000000000002'),
  'owner of active draft kept (even though account is 5 days old)');
select pg_temp.check(not exists (select 1 from auth.users where id = 'a0000000-0000-0000-0000-000000000004'),
  'anonymous user who never saved, 3 days old, deleted');
select pg_temp.check(exists (select 1 from auth.users where id = 'a0000000-0000-0000-0000-000000000005'),
  'anonymous user who never saved, 1 hour old, kept');
select pg_temp.check(exists (select 1 from public.storage_purge_queue where storage_path like '%/C1/old.pdf'),
  'deleted draft''s file queued for removal');
select pg_temp.check(exists (select 1 from public.storage_purge_queue where storage_path like '%orphan.pdf'),
  'unregistered upload older than 24h queued');
select pg_temp.check(not exists (select 1 from public.storage_purge_queue where storage_path like '%uploading.pdf'),
  'recent unregistered upload left alone');
select pg_temp.check(not exists (select 1 from public.storage_purge_queue where storage_path like '%/C1/new.pdf'),
  'submitted application''s file not queued');

-- 8. Running it again changes nothing
do $$ declare r record; begin
  set local role service_role;
  select * into r from public.run_draft_cleanup();
  reset role;
  perform pg_temp.check(r.drafts_deleted = 0 and r.users_deleted = 0 and r.files_queued = 0, 'second run is a no-op');
end $$;

-- 9. Applicants cannot see the purge queue
do $$ declare n int; begin
  set local role authenticated;
  select count(*) into n from public.storage_purge_queue;
  reset role;
  perform pg_temp.check(false, 'applicants cannot read purge queue');
exception when insufficient_privilege then
  reset role;
  perform pg_temp.check(true, 'applicants cannot read purge queue');
end $$;
