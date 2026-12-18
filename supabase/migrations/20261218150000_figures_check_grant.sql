-- =============================================================================
-- UK Gender Smart 100: explicit EXECUTE on category_figures_shape_ok()
--
-- The check constraint application_categories_figures_shape calls this
-- function, so the role that saves a category must be able to run it. Until
-- now it relied on PostgreSQL's default EXECUTE for PUBLIC. Hosted Supabase
-- projects may not keep that default, which would make every category save
-- fail with "permission denied". Grant it explicitly, only where needed.
--
-- Who writes application_categories:
--   authenticated  applicants saving a category (RLS limits them to own drafts)
--   postgres       owner; submit_application() and run_draft_cleanup() run as it
-- anon and service_role never write the table.
-- =============================================================================

revoke execute on function public.category_figures_shape_ok(public.category_code, jsonb) from public, anon;
grant execute on function public.category_figures_shape_ok(public.category_code, jsonb) to authenticated;
