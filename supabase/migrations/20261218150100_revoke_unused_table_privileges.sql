-- =============================================================================
-- UK Gender Smart 100: remove table privileges the API roles never use
--
-- Supabase's default privileges give anon, authenticated and service_role
-- TRUNCATE, REFERENCES, TRIGGER and (PostgreSQL 17) MAINTAIN on every table
-- that postgres creates in public. The Data API cannot use them, but TRUNCATE
-- ignores row-level security, so they are removed (least privilege). This
-- matters most for application_cpp (Part E, restricted).
--
-- Every privilege the app does use is granted explicitly in the migration
-- that creates the table; those grants are untouched.
--
-- The default privileges are changed too, so tables created by later
-- migrations start with nothing for these roles and need explicit grants,
-- as every table here already has. Sequences and functions are not changed.
-- =============================================================================

revoke truncate, references, trigger on all tables in schema public
  from anon, authenticated, service_role;

alter default privileges for role postgres in schema public
  revoke truncate, references, trigger on tables from anon, authenticated, service_role;

-- MAINTAIN exists from PostgreSQL 17 (the hosted version). Skipped on older
-- servers, such as a throwaway test database.
do $$
begin
  if current_setting('server_version_num')::int >= 170000 then
    execute 'revoke maintain on all tables in schema public from anon, authenticated, service_role';
    execute 'alter default privileges for role postgres in schema public
               revoke maintain on tables from anon, authenticated, service_role';
  end if;
end $$;
