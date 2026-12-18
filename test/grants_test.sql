-- Exact privileges of anon, authenticated and service_role on everything in
-- public. Hosted Supabase projects grant tables nothing by default, so what
-- the migrations grant is all a role gets. Any new table, view or function
-- must be added here, which makes every grant a deliberate decision.
-- Prints PASS/FAIL lines.
\set ON_ERROR_STOP on
set client_min_messages = notice;

create or replace function pg_temp.check(ok boolean, label text) returns void language plpgsql as $$
begin raise notice '%  %', case when ok then 'PASS' else 'FAIL' end, label; end $$;

-- Table-level privileges a role holds on a table or view, sorted: 'DELETE,INSERT,SELECT'.
create or replace function pg_temp.table_privs(t text, r text) returns text language sql as $$
  select coalesce(string_agg(a.privilege_type, ',' order by a.privilege_type), '')
  from pg_class c, aclexplode(c.relacl) a
  where c.oid = ('public.' || t)::regclass and a.grantee = r::regrole
$$;

-- Columns a role holds a column-level privilege on, sorted.
create or replace function pg_temp.col_privs(t text, r text, p text) returns text language sql as $$
  select coalesce(string_agg(att.attname, ',' order by att.attname), '')
  from pg_attribute att, aclexplode(att.attacl) a
  where att.attrelid = ('public.' || t)::regclass and not att.attisdropped
    and a.grantee = r::regrole and a.privilege_type = p
$$;

-- 1. Table-level privileges, exactly
do $$
declare
  e record;
  got text;
begin
  for e in
    select * from (values
      ('programme_settings',     'SELECT', 'SELECT', ''),
      ('applications',           '',       'SELECT', ''),
      ('evidence_items',         '',       'DELETE,INSERT,SELECT', ''),
      ('evidence_usage',         '',       'SELECT', ''),
      ('application_categories', '',       'SELECT', ''),
      ('application_cpp',        '',       'SELECT', ''),
      ('storage_purge_queue',    '',       '',       'DELETE,SELECT'),
      ('form_rules',             '',       '',       '')
    ) v (tbl, anon, authenticated, service_role)
  loop
    got := pg_temp.table_privs(e.tbl, 'anon');
    perform pg_temp.check(got = e.anon, format('%s: anon has [%s] (want [%s])', e.tbl, got, e.anon));
    got := pg_temp.table_privs(e.tbl, 'authenticated');
    perform pg_temp.check(got = e.authenticated,
      format('%s: authenticated has [%s] (want [%s])', e.tbl, got, e.authenticated));
    got := pg_temp.table_privs(e.tbl, 'service_role');
    perform pg_temp.check(got = e.service_role,
      format('%s: service_role has [%s] (want [%s])', e.tbl, got, e.service_role));
  end loop;
end $$;

-- 2. Nothing in public is missing from the list above
select pg_temp.check(
  coalesce(string_agg(c.relname, ', '), '') = '',
  'every table and view in public is listed in this test: unlisted [' || coalesce(string_agg(c.relname, ', '), '') || ']')
from pg_class c join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public' and c.relkind in ('r', 'v', 'm', 'p', 'f', 'S')
  and c.relname not in ('programme_settings', 'applications', 'evidence_items', 'evidence_usage',
                        'application_categories', 'application_cpp', 'storage_purge_queue', 'form_rules');

-- 3. Column-level grants: only authenticated has any
select pg_temp.check(
  not exists (
    select 1 from pg_attribute att join pg_class c on c.oid = att.attrelid
      join pg_namespace n on n.oid = c.relnamespace, aclexplode(att.attacl) a
    where n.nspname = 'public' and a.grantee in ('anon'::regrole, 'service_role'::regrole)),
  'anon and service_role hold no column-level privileges');

-- applications: applicants never write ownership, status, timestamps,
-- the declaration time or the spectrum (only submit_application() does).
do $$
declare
  col text;
  ins text := pg_temp.col_privs('applications', 'authenticated', 'INSERT');
  upd text := pg_temp.col_privs('applications', 'authenticated', 'UPDATE');
begin
  foreach col in array array['owner_id', 'status', 'created_at', 'updated_at', 'submitted_at',
                             'declared_at', 'spectrum_overall', 'spectrum_highest'] loop
    perform pg_temp.check(not has_column_privilege('authenticated', 'public.applications', col, 'INSERT')
                      and not has_column_privilege('authenticated', 'public.applications', col, 'UPDATE'),
      'applications.' || col || ': applicants cannot insert or update it');
  end loop;
  perform pg_temp.check(not has_column_privilege('authenticated', 'public.applications', 'id', 'UPDATE'),
    'applications.id: applicants cannot update it');
  perform pg_temp.check(cardinality(string_to_array(ins, ',')) = 28,
    format('applications: authenticated may insert 28 columns (has %s)', cardinality(string_to_array(ins, ','))));
  perform pg_temp.check(cardinality(string_to_array(upd, ',')) = 30,
    format('applications: authenticated may update 30 columns (has %s)', cardinality(string_to_array(upd, ','))));
end $$;

select pg_temp.check(
  pg_temp.col_privs('application_categories', 'authenticated', 'INSERT')
    = 'application_id,applies,category,entered,figures,star_action,star_result,star_situation,star_task,where_you_stand',
  'application_categories: authenticated insert columns exactly');
select pg_temp.check(
  pg_temp.col_privs('application_categories', 'authenticated', 'UPDATE')
    = 'applies,entered,figures,star_action,star_result,star_situation,star_task,where_you_stand',
  'application_categories: authenticated update columns exactly');

-- 4. Part E (application_cpp) is restricted
select pg_temp.check(
  pg_temp.col_privs('application_cpp', 'authenticated', 'INSERT')
    = 'application_id,e1_join_cpp,e2_seek_capital,e3_amount',
  'Part E: authenticated insert columns exactly');
select pg_temp.check(
  pg_temp.col_privs('application_cpp', 'authenticated', 'UPDATE') = 'e1_join_cpp,e2_seek_capital,e3_amount',
  'Part E: authenticated update columns exactly');
select pg_temp.check(not has_table_privilege('authenticated', 'public.application_cpp', 'DELETE, TRUNCATE'),
  'Part E: authenticated cannot delete or truncate');
do $$
declare r text;
begin
  foreach r in array array['anon', 'service_role'] loop
    perform pg_temp.check(
      not has_table_privilege(r, 'public.application_cpp',
            'SELECT, INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER')
      and not has_any_column_privilege(r, 'public.application_cpp', 'SELECT, INSERT, UPDATE, REFERENCES'),
      'Part E: ' || r || ' has no privilege at all');
  end loop;
end $$;

-- 5. Functions: who may EXECUTE (PUBLIC grants count, so this catches defaults)
do $$
declare
  f record;
  want text;
  got text;
begin
  for f in
    select p.oid, p.proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' order by p.proname
  loop
    want := case f.proname
      when 'category_figures_shape_ok' then 'authenticated'
      when 'start_application'         then 'authenticated'
      when 'submit_application'        then 'authenticated'
      when 'run_draft_cleanup'         then 'service_role'
      else '' end;
    select coalesce(string_agg(r, ',' order by r), '') into got
    from unnest(array['anon', 'authenticated', 'service_role']) r
    where has_function_privilege(r, f.oid, 'EXECUTE');
    perform pg_temp.check(got = want, format('%s(): executable by [%s] (want [%s])', f.proname, got, want));
  end loop;
end $$;

-- 6. Tables created by later migrations start with nothing for these roles
begin;
create table public._grants_probe (x int);
select pg_temp.check(
  pg_temp.table_privs('_grants_probe', 'anon') = ''
  and pg_temp.table_privs('_grants_probe', 'authenticated') = ''
  and pg_temp.table_privs('_grants_probe', 'service_role') = '',
  'a new table in public gives anon, authenticated and service_role nothing by default');
rollback;
