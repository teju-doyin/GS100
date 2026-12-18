-- Tests for 20261213140000_last_step.sql. Prints PASS/FAIL lines.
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

-- Run SQL as a user and report how many rows it changed (RLS silently skips rows).
create or replace function pg_temp.rows_changed(as_user uuid, sql text)
returns int language plpgsql as $$
declare n int;
begin
  perform set_config('request.jwt.claim.sub', as_user::text, true);
  execute 'set local role authenticated';
  execute sql;
  get diagnostics n = row_count;
  execute 'reset role';
  return n;
end $$;

create or replace function pg_temp.check(ok boolean, label text) returns void language plpgsql as $$
begin raise notice '%  %', case when ok then 'PASS' else 'FAIL' end, label; end $$;

begin;

-- Fixtures (as superuser). IDs are unique to this file.
insert into auth.users (id, email, is_anonymous) values
  ('b1000000-0000-0000-0000-000000000001', null, true),  -- Hana
  ('b1000000-0000-0000-0000-000000000002', null, true);  -- Ivo
insert into public.applications (id, owner_id) values
  ('b2000000-0000-0000-0000-000000000001', 'b1000000-0000-0000-0000-000000000001');

select pg_temp.check(
  (select last_step from public.applications where id = 'b2000000-0000-0000-0000-000000000001') = 1,
  'a new draft starts at step 1');

select pg_temp.expect('applicant records the step they left off at', 'b1000000-0000-0000-0000-000000000001',
  $q$update public.applications set last_step = 4 where id = 'b2000000-0000-0000-0000-000000000001'$q$, null);
select pg_temp.check(
  (select last_step from public.applications where id = 'b2000000-0000-0000-0000-000000000001') = 4,
  'last_step saved');

select pg_temp.expect('Review (11) accepted', 'b1000000-0000-0000-0000-000000000001',
  $q$update public.applications set last_step = 11 where id = 'b2000000-0000-0000-0000-000000000001'$q$, null);

select pg_temp.expect('step 0 refused', 'b1000000-0000-0000-0000-000000000001',
  $q$update public.applications set last_step = 0 where id = 'b2000000-0000-0000-0000-000000000001'$q$,
  'applications_last_step_range');

select pg_temp.expect('step 12 refused', 'b1000000-0000-0000-0000-000000000001',
  $q$update public.applications set last_step = 12 where id = 'b2000000-0000-0000-0000-000000000001'$q$,
  'applications_last_step_range');

select pg_temp.check(
  pg_temp.rows_changed('b1000000-0000-0000-0000-000000000002',
    $q$update public.applications set last_step = 2 where id = 'b2000000-0000-0000-0000-000000000001'$q$) = 0,
  'other user cannot change the applicant''s last_step');

-- After submit the draft is locked.
update public.applications set status = 'submitted' where id = 'b2000000-0000-0000-0000-000000000001';
select pg_temp.check(
  pg_temp.rows_changed('b1000000-0000-0000-0000-000000000001',
    $q$update public.applications set last_step = 3 where id = 'b2000000-0000-0000-0000-000000000001'$q$) = 0,
  'last_step locked after submit');

rollback;
