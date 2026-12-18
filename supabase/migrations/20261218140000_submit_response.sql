-- =============================================================================
-- UK Gender Smart 100: a smaller submit response (decision 67; PRD 4.3, 5.8)
--
--   * submit_application() returns only what the confirmation page and the
--     Gender Spectrum report need: ok, submittedAt, declaredAt, businessName
--     and spectrum (overall, highest, positions). The answers, categories,
--     figures, stories and evidence are no longer returned.
--
-- submit_application() is otherwise unchanged (20261218120000): every rule is
-- checked, the declaration time recorded and the spectrum stored as before.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- submit_application()
-- -----------------------------------------------------------------------------
create or replace function public.submit_application() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_rules     jsonb;
  v_app       public.applications;
  v_values    jsonb;
  v_cpp       jsonb;
  v_errors    jsonb := '[]';
  v_section   text;
  v_field     jsonb;
  v_code      text;
  v_cat       text;
  v_row       jsonb;
  v_entered   text[] := '{}';
  v_evidence  int;
  v_cat_errs  jsonb;
  v_steps     smallint[];
  v_positions smallint[];
  v_overall   smallint;
  v_highest   smallint;
begin
  select * into v_app from public.applications a
   where a.owner_id = auth.uid() and a.status = 'draft'
   for update;
  if not found then
    return jsonb_build_object('ok', false, 'reason', 'no_draft');
  end if;

  select r.rules into v_rules from public.form_rules r where r.id;
  v_values := to_jsonb(v_app);
  select to_jsonb(c) into v_cpp from public.application_cpp c where c.application_id = v_app.id;
  v_cpp := coalesce(v_cpp, '{}');

  -- Part A, B, D, E and the declarations: field id = column name.
  foreach v_section in array array['A', 'B', 'D', 'E', 'declarations'] loop
    for v_field in select f from jsonb_array_elements(v_rules #> array['sections', v_section]) s (f) loop
      v_code := case when v_section = 'E'
        then public.form_check_field(v_field, v_cpp -> (v_field ->> 'id'), v_cpp)
        else public.form_check_field(v_field, v_values -> (v_field ->> 'id'), v_values)
      end;
      if v_code is not null then
        v_errors := v_errors || jsonb_build_object(
          'step', (v_rules #>> array['steps', v_section])::int, 'key', v_field ->> 'id', 'code', v_code);
      end if;
    end loop;
  end loop;

  -- Categories: entered unless the applicant chose No (no row = default Yes).
  -- Where you stand is required in every category, entered or not (decision
  -- 40); a category not entered is checked on that answer only (PRD 5.2).
  for v_cat in select k from jsonb_object_keys(v_rules -> 'categories') k order by k loop
    select to_jsonb(c) into v_row from public.application_categories c
     where c.application_id = v_app.id and c.category::text = v_cat;
    if v_row is not null and (v_row ->> 'entered')::boolean is false then
      v_code := public.form_check_field(v_rules #> array['categories', v_cat, 'stand'], v_row -> 'where_you_stand', '{}');
      if v_code is not null then
        v_errors := v_errors || jsonb_build_object(
          'step', (v_rules #>> array['steps', v_cat])::int, 'key', 'where_you_stand', 'code', v_code);
      end if;
      continue;
    end if;
    v_entered := v_entered || v_cat;
    select count(*) into v_evidence from public.evidence_items e
     where e.application_id = v_app.id and e.category::text = v_cat;
    v_cat_errs := public.form_category_errors(v_rules #> array['categories', v_cat], v_row, v_evidence);
    select coalesce(jsonb_agg(e || jsonb_build_object('step', (v_rules #>> array['steps', v_cat])::int)), '[]')
      into v_cat_errs from jsonb_array_elements(v_cat_errs) x (e);
    v_errors := v_errors || v_cat_errs;
  end loop;

  if cardinality(v_entered) < (v_rules #>> '{categoriesEntered,min}')::int
     or cardinality(v_entered) > (v_rules #>> '{categoriesEntered,max}')::int then
    v_errors := v_errors || jsonb_build_object(
      'step', (v_rules #>> '{steps,review}')::int, 'key', 'categories', 'code', 'categories_count');
  end if;

  if jsonb_array_length(v_errors) > 0 then
    -- The failing steps show Needs attention (Review itself is not marked).
    select coalesce(array_agg(distinct (e ->> 'step')::smallint order by (e ->> 'step')::smallint), '{}')
      into v_steps from jsonb_array_elements(v_errors) x (e)
     where (e ->> 'step')::int <> (v_rules #>> '{steps,review}')::int;
    update public.applications a
       set attention_steps = (select coalesce(array_agg(distinct s order by s), '{}')
                                from unnest(a.attention_steps || v_steps) s)
     where a.id = v_app.id;
    return jsonb_build_object('ok', false, 'errors', v_errors, 'steps', to_jsonb(v_steps));
  end if;

  -- Spectrum, from all five categories' answers, entered or not (decision 40).
  -- Every category has a row with Where you stand by now: checked above.
  select array_agg(c.where_you_stand) into v_positions from public.application_categories c
   where c.application_id = v_app.id;
  v_overall := public.spectrum_mode(v_positions);
  select max(p) into v_highest from unnest(v_positions) p;

  update public.applications a
     set declared_at = now(),
         spectrum_overall = v_overall,
         spectrum_highest = v_highest,
         status = 'submitted'
   where a.id = v_app.id
  returning * into v_app;

  -- Only what the confirmation page and report need (PRD 4.3, 4.4; decision
  -- 67): the business name, the times and the spectrum. No answers: the
  -- applicant has just seen them on Review, and the application is detached
  -- now and cannot be fetched again.
  return jsonb_build_object(
    'ok', true,
    'submittedAt', v_app.submitted_at,
    'declaredAt', v_app.declared_at,
    'businessName', v_app.a_business_name,
    'spectrum', jsonb_build_object(
      'overall', v_overall,
      'highest', v_highest,
      'positions', (
        select coalesce(jsonb_object_agg(c.category, c.where_you_stand), '{}')
        from public.application_categories c
        where c.application_id = v_app.id))
  );
end;
$$;

revoke execute on function public.submit_application() from public, anon;
grant execute on function public.submit_application() to authenticated;
