-- Tests for 20261213130000_one_draft_per_applicant.sql. Prints PASS/FAIL lines.
-- The concurrent double click is in test/start_application_concurrency_test.sh.
\set ON_ERROR_STOP on
set client_min_messages = notice;

-- Run SQL as a user; expect success (want = null) or an error containing want.
create or replace function pg_temp.expect(label text, as_user uuid, sql text, want text)
returns void language plpgsql as $$
declare got_msg text;
begin
  perform set_config('request.jwt.claim.sub', coalesce(as_user::text, ''), true);
  execute 'set local role authenticated';
  begin
    execute sql;
    execute 'reset role';
    if want is null then raise notice 'PASS  %', label;
    else raise notice 'FAIL  % (expected %, got success)', label, want; end if;
  exception when others then
    get stacked diagnostics got_msg = message_text;
    execute 'reset role';
    if want is not null and got_msg ilike '%' || want || '%' then
      raise notice 'PASS  % -> %', label, got_msg;
    else
      raise notice 'FAIL  % (expected %, got: %)', label, coalesce(want, 'success'), got_msg;
    end if;
  end;
end $$;

-- Call start_application() as a user and return the draft id it gives back.
create or replace function pg_temp.start_as(as_user uuid) returns uuid language plpgsql as $$
declare v uuid;
begin
  perform set_config('request.jwt.claim.sub', as_user::text, true);
  execute 'set local role authenticated';
  select public.start_application() into v;
  execute 'reset role';
  return v;
end $$;

create or replace function pg_temp.check(ok boolean, label text) returns void language plpgsql as $$
begin raise notice '%  %', case when ok then 'PASS' else 'FAIL' end, label; end $$;

create or replace function pg_temp.drafts_of(u uuid) returns int language sql as $$
  select count(*)::int from public.applications where owner_id = u and status = 'draft' $$;

begin;

-- Fixtures (as superuser). IDs are unique to this file.
insert into auth.users (id, email, is_anonymous) values
  ('a1000000-0000-0000-0000-000000000001', null, true),                 -- Erin
  ('a1000000-0000-0000-0000-000000000002', null, true),                 -- Femi
  ('a1000000-0000-0000-0000-000000000003', 'grace@example.com', false), -- Grace (permanent)
  ('a1000000-0000-0000-0000-000000000004', null, true);                 -- Erin's fresh session

-- Draft ids returned by start_application(), by step.
create temporary table ids (k text primary key, id uuid);

-- ---------------------------------------------------------------------------
-- Start application
-- ---------------------------------------------------------------------------
insert into ids select 'erin1', pg_temp.start_as('a1000000-0000-0000-0000-000000000001');
select pg_temp.check(
  (select id from ids where k = 'erin1') is not null
  and pg_temp.drafts_of('a1000000-0000-0000-0000-000000000001') = 1,
  'Start application creates the applicant''s draft');

insert into ids select 'erin2', pg_temp.start_as('a1000000-0000-0000-0000-000000000001');
select pg_temp.check(
  (select id from ids where k = 'erin2') = (select id from ids where k = 'erin1')
  and pg_temp.drafts_of('a1000000-0000-0000-0000-000000000001') = 1,
  'Start application clicked twice opens the existing draft (same id, still 1 draft)');

-- Answers saved in the draft survive a second Start application.
select pg_temp.expect('applicant saves an answer', 'a1000000-0000-0000-0000-000000000001',
  $q$update public.applications set a_business_name = 'Erin Ltd'
     where owner_id = 'a1000000-0000-0000-0000-000000000001'$q$, null);
insert into ids select 'erin3', pg_temp.start_as('a1000000-0000-0000-0000-000000000001');
select pg_temp.check(
  (select a_business_name from public.applications where id = (select id from ids where k = 'erin3')) = 'Erin Ltd',
  'existing draft returned with its answers intact');

-- ---------------------------------------------------------------------------
-- The index: a second draft for the same applicant is refused
-- ---------------------------------------------------------------------------
select pg_temp.expect('direct second draft for the same applicant refused',
  'a1000000-0000-0000-0000-000000000001',
  $q$insert into public.applications default values$q$,
  'applications_one_draft_per_owner');

-- The index is not a policy: it holds for any role, RLS or not.
do $$ begin
  insert into public.applications (owner_id) values ('a1000000-0000-0000-0000-000000000001');
  perform pg_temp.check(false, 'second draft refused for a role that bypasses RLS');
exception when unique_violation then
  perform pg_temp.check(true, 'second draft refused for a role that bypasses RLS');
end $$;

-- ---------------------------------------------------------------------------
-- Other applicants and fresh sessions
-- ---------------------------------------------------------------------------
insert into ids select 'femi', pg_temp.start_as('a1000000-0000-0000-0000-000000000002');
select pg_temp.check(
  (select id from ids where k = 'femi') <> (select id from ids where k = 'erin1')
  and pg_temp.drafts_of('a1000000-0000-0000-0000-000000000002') = 1,
  'another applicant gets their own draft');

-- save_later_enabled off: "start fresh" = sign out + new anonymous session.
insert into ids select 'fresh', pg_temp.start_as('a1000000-0000-0000-0000-000000000004');
select pg_temp.check(
  (select id from ids where k = 'fresh') <> (select id from ids where k = 'erin1')
  and pg_temp.drafts_of('a1000000-0000-0000-0000-000000000004') = 1
  and pg_temp.drafts_of('a1000000-0000-0000-0000-000000000001') = 1,
  'start fresh: new session gets a new draft; the old session''s draft is untouched');

-- ---------------------------------------------------------------------------
-- Only drafts are constrained
-- ---------------------------------------------------------------------------
-- Grace is a permanent user, so she is not deleted on submit.
insert into ids select 'grace1', pg_temp.start_as('a1000000-0000-0000-0000-000000000003');
update public.applications set status = 'submitted' where id = (select id from ids where k = 'grace1');
insert into ids select 'grace2', pg_temp.start_as('a1000000-0000-0000-0000-000000000003');
select pg_temp.check(
  (select id from ids where k = 'grace2') <> (select id from ids where k = 'grace1')
  and pg_temp.drafts_of('a1000000-0000-0000-0000-000000000003') = 1
  and (select status from public.applications where id = (select id from ids where k = 'grace1')) = 'submitted',
  'after submit, the same user can start a new draft (index covers drafts only)');

-- ---------------------------------------------------------------------------
-- Who may call it
-- ---------------------------------------------------------------------------
select pg_temp.expect('Start application without a session refused', null,
  $q$select public.start_application()$q$, 'needs a session');

do $$ begin
  set local role anon;
  perform public.start_application();
  reset role;
  perform pg_temp.check(false, 'anon role cannot call start_application');
exception when insufficient_privilege then
  reset role;
  perform pg_temp.check(true, 'anon role cannot call start_application');
end $$;

rollback;
