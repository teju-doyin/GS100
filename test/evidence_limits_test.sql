-- Tests for 20261208120000_evidence_limits.sql. Prints PASS/FAIL lines.
\set ON_ERROR_STOP on
set client_min_messages = notice;

-- Helper: run SQL as a given user and expect an error hint (or success when hint is null)
create or replace function pg_temp.expect(label text, as_user uuid, sql text, want_hint text)
returns void language plpgsql as $$
declare got_hint text; got_msg text;
begin
  perform set_config('request.jwt.claim.sub', coalesce(as_user::text, ''), true);
  execute 'set local role authenticated';
  begin
    execute sql;
    execute 'reset role';
    if want_hint is null then raise notice 'PASS  %', label;
    else raise notice 'FAIL  % (expected %, got success)', label, want_hint; end if;
  exception when others then
    get stacked diagnostics got_hint = pg_exception_hint, got_msg = message_text;
    execute 'reset role';
    if want_hint is not null and (got_hint = want_hint or got_msg ilike '%' || want_hint || '%') then
      raise notice 'PASS  % -> %', label, got_msg;
    else
      raise notice 'FAIL  % (expected %, got: % / %)', label, coalesce(want_hint,'success'), got_hint, got_msg;
    end if;
  end;
end $$;

-- Fixtures (as superuser)
insert into auth.users values
  ('11111111-1111-1111-1111-111111111111', 'alice@example.com'),
  ('22222222-2222-2222-2222-222222222222', 'bob@example.com');

insert into public.applications (id, owner_id) values
  ('aaaaaaaa-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111'),
  ('bbbbbbbb-0000-0000-0000-000000000002', '22222222-2222-2222-2222-222222222222');

-- Simulated uploaded objects (Storage sets metadata.size and mimetype)
insert into storage.objects (bucket_id, name, metadata) values
  ('evidence', 'aaaaaaaa-0000-0000-0000-000000000001/C2/f1.pdf',  '{"size": 4194304, "mimetype": "application/pdf"}'),  -- 4 MB
  ('evidence', 'aaaaaaaa-0000-0000-0000-000000000001/C2/f2.pdf',  '{"size": 5242880, "mimetype": "application/pdf"}'),  -- 5 MB
  ('evidence', 'aaaaaaaa-0000-0000-0000-000000000001/C2/f3.pdf',  '{"size": 2097152, "mimetype": "application/pdf"}'),  -- 2 MB
  ('evidence', 'aaaaaaaa-0000-0000-0000-000000000001/C3/f4.pdf',  '{"size": 9437184, "mimetype": "application/pdf"}'),  -- 9 MB
  ('evidence', 'aaaaaaaa-0000-0000-0000-000000000001/C3/f5.pdf',  '{"size": 1048576, "mimetype": "application/pdf"}'),  -- 1 MB
  ('evidence', 'aaaaaaaa-0000-0000-0000-000000000001/C1/photo.png', '{"size": 1048576, "mimetype": "image/png"}');

\set A '''aaaaaaaa-0000-0000-0000-000000000001'''
\set ALICE '''11111111-1111-1111-1111-111111111111'''
\set BOB '''22222222-2222-2222-2222-222222222222'''

begin;
-- 1. File OK, and the client's size is ignored in favour of Storage's
select pg_temp.expect('file 4 MB accepted (client lies size=1)', :ALICE::uuid,
  $q$insert into public.evidence_items (application_id, category, kind, file_name, storage_path, size_bytes)
     values ('aaaaaaaa-0000-0000-0000-000000000001','C2','file','f1.pdf','aaaaaaaa-0000-0000-0000-000000000001/C2/f1.pdf', 1)$q$, null);
select case when size_bytes = 4194304 then 'PASS  size taken from storage' else 'FAIL  size taken from client' end
  from public.evidence_items where storage_path like '%f1.pdf';

-- 2. 4 MB + 5 MB = 9 MB: OK
select pg_temp.expect('second file, 9 MB total accepted', :ALICE::uuid,
  $q$insert into public.evidence_items (application_id, category, kind, file_name, storage_path)
     values ('aaaaaaaa-0000-0000-0000-000000000001','C2','file','f2.pdf','aaaaaaaa-0000-0000-0000-000000000001/C2/f2.pdf')$q$, null);

-- 3. +2 MB = 11 MB: refused
select pg_temp.expect('third file over 10 MB refused', :ALICE::uuid,
  $q$insert into public.evidence_items (application_id, category, kind, file_name, storage_path)
     values ('aaaaaaaa-0000-0000-0000-000000000001','C2','file','f3.pdf','aaaaaaaa-0000-0000-0000-000000000001/C2/f3.pdf')$q$, 'evidence_max_bytes');

-- 4. Link (0 MB) as third item: OK
select pg_temp.expect('link as third item accepted', :ALICE::uuid,
  $q$insert into public.evidence_items (application_id, category, kind, url)
     values ('aaaaaaaa-0000-0000-0000-000000000001','C2','link','https://example.com/policy')$q$, null);

-- 5. Fourth item: refused
select pg_temp.expect('fourth item refused', :ALICE::uuid,
  $q$insert into public.evidence_items (application_id, category, kind, url)
     values ('aaaaaaaa-0000-0000-0000-000000000001','C2','link','https://example.com/other')$q$, 'evidence_max_items');

-- 6. Limits are per category: C3 has its own 10 MB (9 + 1 = 10 exactly, allowed)
select pg_temp.expect('other category has its own quota (9 MB)', :ALICE::uuid,
  $q$insert into public.evidence_items (application_id, category, kind, file_name, storage_path)
     values ('aaaaaaaa-0000-0000-0000-000000000001','C3','file','f4.pdf','aaaaaaaa-0000-0000-0000-000000000001/C3/f4.pdf')$q$, null);
select pg_temp.expect('exactly 10 MB allowed', :ALICE::uuid,
  $q$insert into public.evidence_items (application_id, category, kind, file_name, storage_path)
     values ('aaaaaaaa-0000-0000-0000-000000000001','C3','file','f5.pdf','aaaaaaaa-0000-0000-0000-000000000001/C3/f5.pdf')$q$, null);
select pg_temp.expect('non-PDF refused', :ALICE::uuid,
  $q$insert into public.evidence_items (application_id, category, kind, file_name, storage_path)
     values ('aaaaaaaa-0000-0000-0000-000000000001','C1','file','photo.png','aaaaaaaa-0000-0000-0000-000000000001/C1/photo.png')$q$, 'evidence_bad_type');
-- Deleting a user who owns an application is blocked (protects submitted data)
do $$ begin
  delete from auth.users where id = '11111111-1111-1111-1111-111111111111';
  raise notice 'FAIL  user with application was deleted';
exception when foreign_key_violation then
  raise notice 'PASS  user with an application cannot be deleted';
end $$;

-- 7. Bad links
select pg_temp.expect('link without http(s) refused', :ALICE::uuid,
  $q$insert into public.evidence_items (application_id, category, kind, url)
     values ('aaaaaaaa-0000-0000-0000-000000000001','C1','link','ftp://example.com')$q$, 'evidence_link_shape');
select pg_temp.expect('javascript: link refused', :ALICE::uuid,
  $q$insert into public.evidence_items (application_id, category, kind, url)
     values ('aaaaaaaa-0000-0000-0000-000000000001','C1','link','javascript:alert(1)')$q$, 'evidence_link_shape');

-- 8. File not actually uploaded
select pg_temp.expect('unregistered file refused', :ALICE::uuid,
  $q$insert into public.evidence_items (application_id, category, kind, file_name, storage_path)
     values ('aaaaaaaa-0000-0000-0000-000000000001','C1','file','x.pdf','aaaaaaaa-0000-0000-0000-000000000001/C1/x.pdf')$q$, 'evidence_file_missing');

-- 9. Path pointing at another category's file (quota dodge)
select pg_temp.expect('file path in another category refused', :ALICE::uuid,
  $q$insert into public.evidence_items (application_id, category, kind, file_name, storage_path)
     values ('aaaaaaaa-0000-0000-0000-000000000001','C1','file','f3.pdf','aaaaaaaa-0000-0000-0000-000000000001/C2/f3.pdf')$q$, 'evidence_bad_path');

-- 10. Bob cannot add evidence to Alice's application
select pg_temp.expect('other user cannot add evidence', :BOB::uuid,
  $q$insert into public.evidence_items (application_id, category, kind, url)
     values ('aaaaaaaa-0000-0000-0000-000000000001','C1','link','https://example.com')$q$, 'row-level security');

-- 11. Bob cannot see Alice's evidence
do $$ declare n int; begin
  perform set_config('request.jwt.claim.sub', '22222222-2222-2222-2222-222222222222', true);
  set local role authenticated;
  select count(*) into n from public.evidence_items;
  reset role;
  raise notice '%  other user sees % of Alice''s evidence rows', case when n = 0 then 'PASS' else 'FAIL' end, n;
end $$;

-- 12. Applicant cannot submit by updating status directly
select pg_temp.expect('applicant cannot change status', :ALICE::uuid,
  $q$update public.applications set status = 'submitted' where id = 'aaaaaaaa-0000-0000-0000-000000000001'$q$, 'permission denied');

-- 13. Usage view
do $$ declare r record; begin
  perform set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', true);
  set local role authenticated;
  for r in select category, item_count, total_bytes from public.evidence_usage order by category loop
    raise notice 'INFO  usage % : % items, % bytes', r.category, r.item_count, r.total_bytes;
  end loop;
  reset role;
end $$;

-- 14. After submission (done by the future submit function, simulated here as superuser)
update public.applications set status = 'submitted', submitted_at = now()
  where id = 'aaaaaaaa-0000-0000-0000-000000000001';
select pg_temp.expect('no new evidence after submit', :ALICE::uuid,
  $q$insert into public.evidence_items (application_id, category, kind, url)
     values ('aaaaaaaa-0000-0000-0000-000000000001','C1','link','https://example.com')$q$, 'application_locked');
-- Delete after submit: RLS hides the row from DELETE, so nothing is removed
do $$ declare before_n int; after_n int; begin
  select count(*) into before_n from public.evidence_items;
  perform set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', true);
  set local role authenticated;
  delete from public.evidence_items;
  reset role;
  select count(*) into after_n from public.evidence_items;
  raise notice '%  delete after submit removed % rows', case when before_n = after_n then 'PASS' else 'FAIL' end, before_n - after_n;
end $$;
-- Even a role that bypasses RLS is stopped by the trigger. service_role has
-- no DELETE grant in the migrations; give it one inside this transaction
-- (rolled back below) so the trigger, not the missing grant, is what's tested.
grant delete on public.evidence_items to service_role;
do $$ begin
  set local role service_role;
  delete from public.evidence_items;
  reset role;
  raise notice 'FAIL  service role deleted evidence after submit';
exception when others then
  reset role;
  if sqlerrm ilike '%after the application is submitted%' then
    raise notice 'PASS  service role blocked after submit -> %', sqlerrm;
  else
    raise notice 'FAIL  service role blocked for the wrong reason -> %', sqlerrm;
  end if;
end $$;
rollback;

-- 15. Concurrency: lock serialises. Two separate sessions are simulated in the shell script.
