-- Minimal stand-ins for the Supabase pieces the migration relies on.
-- For local testing only; a real Supabase project already has these.
create role anon nologin;
create role authenticated nologin;
create role service_role nologin bypassrls;

create schema auth;
create table auth.users (id uuid primary key, email text,
  is_anonymous boolean not null default false, created_at timestamptz not null default now());
create function auth.uid() returns uuid language sql stable as $$
  select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
$$;
grant usage on schema auth to anon, authenticated, service_role;
grant execute on function auth.uid() to anon, authenticated, service_role;

create schema storage;
create table storage.buckets (
  id text primary key, name text not null, public boolean default false,
  file_size_limit bigint, allowed_mime_types text[]
);
create table storage.objects (
  id uuid primary key default gen_random_uuid(),
  bucket_id text references storage.buckets(id),
  name text, metadata jsonb, created_at timestamptz not null default now(),
  unique (bucket_id, name)
);
grant usage on schema public to anon, authenticated, service_role;

-- Supabase's default privileges for tables that postgres creates in public
-- (local CLI and hosted projects): no SELECT/INSERT/UPDATE/DELETE, but
-- TRUNCATE, REFERENCES, TRIGGER and (PostgreSQL 17) MAINTAIN. Mirrored here so
-- the tests see the same starting point as a real project.
alter default privileges for role postgres in schema public
  grant truncate, references, trigger on tables to anon, authenticated, service_role;
do $$
begin
  if current_setting('server_version_num')::int >= 170000 then
    execute 'alter default privileges for role postgres in schema public
               grant maintain on tables to anon, authenticated, service_role';
  end if;
end $$;
