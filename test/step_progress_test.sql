-- Tests for 20261213150000_step_progress.sql. Prints PASS/FAIL lines.
\set ON_ERROR_STOP on
set client_min_messages = notice;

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

insert into auth.users (id, email, is_anonymous) values
  ('c1000000-0000-0000-0000-000000000001', null, true),  -- Jo
  ('c1000000-0000-0000-0000-000000000002', null, true);  -- Kit
insert into public.applications (id, owner_id) values
  ('c2000000-0000-0000-0000-000000000001', 'c1000000-0000-0000-0000-000000000001');

select pg_temp.check(
  (select visited_steps = '{}' and attention_steps = '{}' from public.applications
    where id = 'c2000000-0000-0000-0000-000000000001'),
  'a new draft has no visited or attention steps');

select pg_temp.expect('applicant records visited and attention steps', 'c1000000-0000-0000-0000-000000000001',
  $q$update public.applications set visited_steps = '{1,2,8}', attention_steps = '{2}'
     where id = 'c2000000-0000-0000-0000-000000000001'$q$, null);

select pg_temp.expect('Review (11) accepted', 'c1000000-0000-0000-0000-000000000001',
  $q$update public.applications set visited_steps = '{1,11}' where id = 'c2000000-0000-0000-0000-000000000001'$q$, null);

select pg_temp.expect('visited step 12 refused', 'c1000000-0000-0000-0000-000000000001',
  $q$update public.applications set visited_steps = '{1,12}' where id = 'c2000000-0000-0000-0000-000000000001'$q$,
  'applications_visited_steps_range');

select pg_temp.expect('attention step 0 refused', 'c1000000-0000-0000-0000-000000000001',
  $q$update public.applications set attention_steps = '{0}' where id = 'c2000000-0000-0000-0000-000000000001'$q$,
  'applications_attention_steps_range');

select pg_temp.expect('null in visited_steps refused', 'c1000000-0000-0000-0000-000000000001',
  $q$update public.applications set visited_steps = null where id = 'c2000000-0000-0000-0000-000000000001'$q$,
  'null value');

select pg_temp.check(
  pg_temp.rows_changed('c1000000-0000-0000-0000-000000000002',
    $q$update public.applications set attention_steps = '{1}' where id = 'c2000000-0000-0000-0000-000000000001'$q$) = 0,
  'other user cannot change the applicant''s progress');

update public.applications set status = 'submitted' where id = 'c2000000-0000-0000-0000-000000000001';
select pg_temp.check(
  pg_temp.rows_changed('c1000000-0000-0000-0000-000000000001',
    $q$update public.applications set visited_steps = '{3}' where id = 'c2000000-0000-0000-0000-000000000001'$q$) = 0,
  'progress locked after submit');

rollback;
