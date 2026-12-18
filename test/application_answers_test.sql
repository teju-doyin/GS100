-- Tests for 20261213120000_application_answers.sql. Prints PASS/FAIL lines.
\set ON_ERROR_STOP on
set client_min_messages = notice;

-- Run SQL as a user; expect success (want = null) or an error containing want
-- in its hint or message (e.g. a constraint name or 'permission denied').
create or replace function pg_temp.expect(label text, as_user uuid, sql text, want text)
returns void language plpgsql as $$
declare got_hint text; got_msg text;
begin
  perform set_config('request.jwt.claim.sub', coalesce(as_user::text, ''), true);
  execute 'set local role authenticated';
  begin
    execute sql;
    execute 'reset role';
    if want is null then raise notice 'PASS  %', label;
    else raise notice 'FAIL  % (expected %, got success)', label, want; end if;
  exception when others then
    get stacked diagnostics got_hint = pg_exception_hint, got_msg = message_text;
    execute 'reset role';
    if want is not null and (got_hint = want or got_msg ilike '%' || want || '%') then
      raise notice 'PASS  % -> %', label, got_msg;
    else
      raise notice 'FAIL  % (expected %, got: % / %)', label, coalesce(want, 'success'), got_hint, got_msg;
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

-- Fixtures (as superuser), inside the transaction so they roll back with the
-- tests. IDs are unique to this file; earlier test files commit their own.
begin;

insert into auth.users (id, email, is_anonymous) values
  ('55555555-5555-5555-5555-555555555555', null, true),   -- Alice
  ('66666666-6666-6666-6666-666666666666', null, true),   -- Bob
  ('77777777-7777-7777-7777-777777777777', null, true),   -- Carol (no draft yet)
  ('88888888-8888-8888-8888-888888888888', null, true);   -- Dan (no draft yet)
insert into public.applications (id, owner_id) values
  ('eeeeeeee-0000-0000-0000-000000000005', '55555555-5555-5555-5555-555555555555'),
  ('ffffffff-0000-0000-0000-000000000006', '66666666-6666-6666-6666-666666666666');

\set A '''eeeeeeee-0000-0000-0000-000000000005'''
\set ALICE '''55555555-5555-5555-5555-555555555555'''
\set BOB '''66666666-6666-6666-6666-666666666666'''

-- ---------------------------------------------------------------------------
-- applications: answer columns
-- ---------------------------------------------------------------------------
select pg_temp.expect('applicant saves Part A, B, D answers on own draft', :ALICE::uuid,
  $q$update public.applications
       set a_business_name = 'Test Ltd', a_sector = 'consumer_goods', a_year_founded = 2015,
           a_employees_fte = 12.5, a_turnover_last12 = 1000000, b1_risks = array['pay_and_progression','other'],
           b3_complaint = 'no', d_anything_else = 'Nothing', decl_1 = true
     where id = 'eeeeeeee-0000-0000-0000-000000000005'$q$, null);

select pg_temp.expect('draft may be incomplete and out of range (validation, not DB)', :ALICE::uuid,
  $q$update public.applications set a_year_founded = 3000, a_employees_fte = -1, a_business_name = null
     where id = 'eeeeeeee-0000-0000-0000-000000000005'$q$, null);

select pg_temp.expect('unknown sector code refused', :ALICE::uuid,
  $q$update public.applications set a_sector = 'Consumer goods' where id = 'eeeeeeee-0000-0000-0000-000000000005'$q$,
  'applications_a_sector_code');

select pg_temp.expect('unknown B1 code refused', :ALICE::uuid,
  $q$update public.applications set b1_risks = array['pay'] where id = 'eeeeeeee-0000-0000-0000-000000000005'$q$,
  'applications_b1_risks_codes');

select pg_temp.expect('B1 "None identified" with another tick refused', :ALICE::uuid,
  $q$update public.applications set b1_risks = array['none_identified','other'] where id = 'eeeeeeee-0000-0000-0000-000000000005'$q$,
  'applications_b1_risks_none_exclusive');

select pg_temp.expect('B1 "None identified" alone accepted', :ALICE::uuid,
  $q$update public.applications set b1_risks = array['none_identified'] where id = 'eeeeeeee-0000-0000-0000-000000000005'$q$, null);

select pg_temp.expect('unknown B3 code refused', :ALICE::uuid,
  $q$update public.applications set b3_complaint = 'maybe' where id = 'eeeeeeee-0000-0000-0000-000000000005'$q$,
  'applications_b3_complaint_code');

select pg_temp.expect('oversized text refused', :ALICE::uuid,
  $q$update public.applications set a_description = repeat('x', 5001) where id = 'eeeeeeee-0000-0000-0000-000000000005'$q$,
  'applications_text_lengths');

select pg_temp.expect('applicant cannot set declared_at', :ALICE::uuid,
  $q$update public.applications set declared_at = now() where id = 'eeeeeeee-0000-0000-0000-000000000005'$q$,
  'permission denied');

select pg_temp.expect('applicant cannot change owner_id', :ALICE::uuid,
  $q$update public.applications set owner_id = '66666666-6666-6666-6666-666666666666' where id = 'eeeeeeee-0000-0000-0000-000000000005'$q$,
  'permission denied');

select pg_temp.check(
  pg_temp.rows_changed(:BOB::uuid,
    $q$update public.applications set a_business_name = 'Hijack' where id = 'eeeeeeee-0000-0000-0000-000000000005'$q$) = 0,
  'other user cannot update Alice''s answers');

-- Start application creates an empty draft: no columns listed, all defaults.
-- Carol and Dan have no draft yet (one draft per applicant, next migration).
select pg_temp.expect('applicant can still create an empty draft (default values)',
  '77777777-7777-7777-7777-777777777777'::uuid,
  $q$insert into public.applications default values$q$, null);
do $$ declare n int; begin
  select count(*) into n from public.applications
   where owner_id = '77777777-7777-7777-7777-777777777777' and status = 'draft' and a_business_name is null;
  perform pg_temp.check(n = 1, 'new empty draft is owned by the applicant, as a draft');
end $$;

select pg_temp.expect('applicant creates a draft with answers',
  '88888888-8888-8888-8888-888888888888'::uuid,
  $q$insert into public.applications (a_business_name) values ('Second Ltd')$q$, null);

select pg_temp.expect('applicant cannot create a draft with declared_at', :ALICE::uuid,
  $q$insert into public.applications (declared_at) values (now())$q$, 'permission denied');

select pg_temp.expect('applicant cannot create a submitted application', :ALICE::uuid,
  $q$insert into public.applications (status) values ('submitted')$q$, 'permission denied');

-- ---------------------------------------------------------------------------
-- application_categories
-- ---------------------------------------------------------------------------
select pg_temp.expect('applicant adds C1 to own draft', :ALICE::uuid,
  $q$insert into public.application_categories (application_id, category, figures, applies, where_you_stand)
     values ('eeeeeeee-0000-0000-0000-000000000005', 'C1',
             '{"C1.1": {"ago_36m": 10, "now": 40}, "C1.2": {"ago_36m": 2, "now": null}}',
             array['gave_equity_or_options_to_women'], 3)$q$, null);

select pg_temp.expect('C3.3 gender pay gap may be negative', :ALICE::uuid,
  $q$insert into public.application_categories (application_id, category, figures)
     values ('eeeeeeee-0000-0000-0000-000000000005', 'C3', '{"C3.3": {"ago_36m": -4.5, "now": -1}}')$q$, null);

select pg_temp.expect('another category''s option code refused', :ALICE::uuid,
  $q$update public.application_categories set applies = array['published_promotion_criteria']
     where application_id = 'eeeeeeee-0000-0000-0000-000000000005' and category = 'C1'$q$,
  'application_categories_applies_codes');

select pg_temp.expect('"None of these" with another tick refused', :ALICE::uuid,
  $q$update public.application_categories set applies = array['none_of_these','gave_equity_or_options_to_women']
     where application_id = 'eeeeeeee-0000-0000-0000-000000000005' and category = 'C1'$q$,
  'application_categories_applies_none_exclusive');

select pg_temp.expect('Where you stand 5 refused', :ALICE::uuid,
  $q$update public.application_categories set where_you_stand = 5
     where application_id = 'eeeeeeee-0000-0000-0000-000000000005' and category = 'C1'$q$,
  'application_categories_where_you_stand_range');

select pg_temp.expect('figures with another category''s code refused', :ALICE::uuid,
  $q$update public.application_categories set figures = '{"C2.1": {"now": 1}}'
     where application_id = 'eeeeeeee-0000-0000-0000-000000000005' and category = 'C1'$q$,
  'application_categories_figures_shape');

select pg_temp.expect('figures with an unknown column refused', :ALICE::uuid,
  $q$update public.application_categories set figures = '{"C1.2": {"ago_12m": 1}}'
     where application_id = 'eeeeeeee-0000-0000-0000-000000000005' and category = 'C1'$q$,
  'application_categories_figures_shape');

select pg_temp.expect('figures with a text value refused', :ALICE::uuid,
  $q$update public.application_categories set figures = '{"C1.2": {"now": "three"}}'
     where application_id = 'eeeeeeee-0000-0000-0000-000000000005' and category = 'C1'$q$,
  'application_categories_figures_shape');

select pg_temp.expect('figures that are not an object refused', :ALICE::uuid,
  $q$update public.application_categories set figures = '[1, 2]'
     where application_id = 'eeeeeeee-0000-0000-0000-000000000005' and category = 'C1'$q$,
  'application_categories_figures_shape');

select pg_temp.expect('applicant cannot delete a category row', :ALICE::uuid,
  $q$delete from public.application_categories where application_id = 'eeeeeeee-0000-0000-0000-000000000005'$q$,
  'permission denied');

select pg_temp.expect('other user cannot add a category to Alice''s draft', :BOB::uuid,
  $q$insert into public.application_categories (application_id, category)
     values ('eeeeeeee-0000-0000-0000-000000000005', 'C2')$q$, 'row-level security');

do $$ declare n int; begin
  perform set_config('request.jwt.claim.sub', '66666666-6666-6666-6666-666666666666', true);
  set local role authenticated;
  select count(*) into n from public.application_categories;
  reset role;
  perform pg_temp.check(n = 0, 'other user sees none of Alice''s categories');
end $$;

-- A category change counts as activity (48-hour expiry)
do $$ declare before_ts timestamptz; after_ts timestamptz; begin
  set local session_replication_role = replica;
  update public.applications set updated_at = now() - interval '10 hours'
   where id = 'eeeeeeee-0000-0000-0000-000000000005';
  set local session_replication_role = origin;
  select updated_at into before_ts from public.applications where id = 'eeeeeeee-0000-0000-0000-000000000005';
  perform pg_temp.rows_changed('55555555-5555-5555-5555-555555555555',
    $q$update public.application_categories set star_task = 'Goal' where category = 'C1'$q$);
  select updated_at into after_ts from public.applications where id = 'eeeeeeee-0000-0000-0000-000000000005';
  perform pg_temp.check(after_ts > before_ts, 'category change updates the draft''s last activity');
end $$;

-- ---------------------------------------------------------------------------
-- application_cpp (Part E, restricted)
-- ---------------------------------------------------------------------------
select pg_temp.expect('applicant saves Part E on own draft', :ALICE::uuid,
  $q$insert into public.application_cpp (application_id, e1_join_cpp, e2_seek_capital, e3_amount)
     values ('eeeeeeee-0000-0000-0000-000000000005', 'yes', 'yes', '200k_to_2m')$q$, null);

select pg_temp.expect('unknown E2 code refused', :ALICE::uuid,
  $q$update public.application_cpp set e2_seek_capital = 'perhaps'
     where application_id = 'eeeeeeee-0000-0000-0000-000000000005'$q$, 'application_cpp_e2_code');

select pg_temp.expect('unknown E3 code refused', :ALICE::uuid,
  $q$update public.application_cpp set e3_amount = '£1m'
     where application_id = 'eeeeeeee-0000-0000-0000-000000000005'$q$, 'application_cpp_e3_code');

do $$ declare n int; begin
  perform set_config('request.jwt.claim.sub', '66666666-6666-6666-6666-666666666666', true);
  set local role authenticated;
  select count(*) into n from public.application_cpp;
  reset role;
  perform pg_temp.check(n = 0, 'other user cannot read Alice''s Part E');
end $$;

do $$ declare n int; begin
  select count(*) into n from pg_policies
   where schemaname = 'public' and tablename = 'application_cpp'
     and not (roles = '{authenticated}' and qual ilike '%owner_id = auth.uid()%'
              or roles = '{authenticated}' and with_check ilike '%owner_id = auth.uid()%');
  perform pg_temp.check(n = 0, 'application_cpp has only applicant-owner policies (no reviewer access)');
end $$;

-- ---------------------------------------------------------------------------
-- After submission (simulated as superuser; the submit function comes later)
-- ---------------------------------------------------------------------------
update public.applications set status = 'submitted' where id = 'eeeeeeee-0000-0000-0000-000000000005';

select pg_temp.check(
  pg_temp.rows_changed(:ALICE::uuid,
    $q$update public.applications set a_business_name = 'Changed' where id = 'eeeeeeee-0000-0000-0000-000000000005'$q$) = 0,
  'answers locked after submit');
select pg_temp.check(
  pg_temp.rows_changed(:ALICE::uuid,
    $q$update public.application_categories set star_action = 'Changed' where application_id = 'eeeeeeee-0000-0000-0000-000000000005'$q$) = 0,
  'categories locked after submit');
select pg_temp.check(
  pg_temp.rows_changed(:ALICE::uuid,
    $q$update public.application_cpp set e1_join_cpp = 'no' where application_id = 'eeeeeeee-0000-0000-0000-000000000005'$q$) = 0,
  'Part E locked after submit');
select pg_temp.expect('no new category after submit', :ALICE::uuid,
  $q$insert into public.application_categories (application_id, category)
     values ('eeeeeeee-0000-0000-0000-000000000005', 'C4')$q$, 'row-level security');

rollback;
