-- Tests for 20261215120000_submit_application.sql (PRD 4.3, 5.8, 11.1) and
-- 20261218120000_stand_in_every_category.sql (decisions 40 to 42) and
-- 20261218130000_phone_number.sql (decision 51).
-- Prints PASS/FAIL lines. Each case starts from a fresh, fully valid draft
-- (built from public.form_rules, so it follows docs/form-content.json),
-- changes one thing, submits as the applicant and checks the outcome.
\set ON_ERROR_STOP on
set client_min_messages = notice;

create or replace function pg_temp.check(ok boolean, label text) returns void language plpgsql as $$
begin raise notice '%  %', case when coalesce(ok, false) then 'PASS' else 'FAIL' end, label; end $$;

create or replace function pg_temp.uid(n int) returns uuid language sql immutable as $$
  select ('e1000000-0000-0000-0000-' || lpad(n::text, 12, '0'))::uuid $$;
create or replace function pg_temp.aid(n int) returns uuid language sql immutable as $$
  select ('e2000000-0000-0000-0000-' || lpad(n::text, 12, '0'))::uuid $$;

-- A complete, valid draft: Part A, B, D, all five categories entered with
-- valid figures (totals 10, "of whom" 5, percentages 50), a tick, position 3,
-- a STAR story and one link each, Part E answered, the five declarations.
create or replace function pg_temp.new_draft(n int) returns uuid language plpgsql as $$
declare
  v_rules   jsonb := (select rules from public.form_rules);
  v_cat     text;
  v_figures jsonb;
  v_applies text;
begin
  insert into auth.users (id, is_anonymous) values (pg_temp.uid(n), true);
  insert into public.applications (
    id, owner_id, a_business_name, a_company_number, a_website, a_year_founded, a_sector, a_employees_fte,
    a_turnover_last12, a_turnover_prev12, a_description, a_contact_name, a_contact_role, a_contact_email,
    a_contact_phone, a_eligible, b1_risks, b2_mitigation, b3_complaint, d_anything_else,
    decl_1, decl_2, decl_3, decl_4, decl_5)
  values (
    pg_temp.aid(n), pg_temp.uid(n), 'Kestrel Test Ltd', '01234567', 'example.org', 2015, 'other', 20,
    1000000, 900000, 'A test business.', 'Test Person', 'Director', 'test@example.org',
    '01234 567890', true, '{pay_and_progression}', 'We review pay every year.', 'no', 'Nothing else.',
    true, true, true, true, true);
  for v_cat in select k from jsonb_object_keys(v_rules -> 'categories') k loop
    select jsonb_object_agg(f ->> 'code', jsonb_build_object('ago_36m', v, 'now', v)) into v_figures
      from (select f, case when f ->> 'type' = 'percentage' then 50 when f ? 'lte' then 5 else 10 end as v
              from jsonb_array_elements(v_rules #> array['categories', v_cat, 'facts']) x (f)) s;
    select o ->> 'value' into v_applies
      from jsonb_array_elements(v_rules #> array['categories', v_cat, 'applies', 'options']) x (o)
     where not coalesce((o ->> 'exclusive')::boolean, false) limit 1;
    insert into public.application_categories (application_id, category, entered, figures, applies, where_you_stand,
      star_situation, star_task, star_action, star_result)
    values (pg_temp.aid(n), v_cat::public.category_code, true, v_figures, array[v_applies], 3,
      'Situation words.', 'Task words.', 'Action words.', 'Result words.');
    insert into public.evidence_items (application_id, category, kind, url)
    values (pg_temp.aid(n), v_cat::public.category_code, 'link', 'https://example.org/' || v_cat);
  end loop;
  insert into public.application_cpp (application_id, e1_join_cpp, e2_seek_capital, e3_amount)
  values (pg_temp.aid(n), 'yes', 'yes', 'over_2m');
  return pg_temp.aid(n);
end $$;

-- Submit as draft n's applicant.
create or replace function pg_temp.submit(n int) returns jsonb language plpgsql as $$
declare v jsonb;
begin
  perform set_config('request.jwt.claim.sub', pg_temp.uid(n)::text, true);
  execute 'set local role authenticated';
  v := public.submit_application();
  execute 'reset role';
  return v;
end $$;

-- Does a failed submit report this error?
create or replace function pg_temp.has(res jsonb, step int, key text, code text) returns boolean language sql as $$
  select coalesce((res ->> 'ok')::boolean, true) = false and exists (
    select 1 from jsonb_array_elements(res -> 'errors') e
    where (e ->> 'step')::int = step and e ->> 'key' = key and e ->> 'code' = code) $$;

-- A fresh draft n, one change (SQL with :app for its id), submitted.
create or replace function pg_temp.try(n int, change text) returns jsonb language plpgsql as $$
begin
  perform pg_temp.new_draft(n);
  if change is not null then execute replace(change, ':app', quote_literal(pg_temp.aid(n))); end if;
  return pg_temp.submit(n);
end $$;

create or replace function pg_temp.words(n int) returns text language sql immutable as $$
  select string_agg('w' || i, ' ') from generate_series(1, n) i $$;

begin;

-- =============================================================================
-- A complete draft submits
-- =============================================================================
do $$
declare res jsonb := pg_temp.try(1, null); a public.applications;
begin
  perform pg_temp.check((res ->> 'ok')::boolean, 'a complete draft submits');
  select * into a from public.applications where id = pg_temp.aid(1);
  perform pg_temp.check(a.status = 'submitted', 'status is submitted');
  perform pg_temp.check(a.owner_id is null, 'the application is detached (owner cleared)');
  perform pg_temp.check(not exists (select 1 from auth.users where id = pg_temp.uid(1)), 'the anonymous user is deleted');
  perform pg_temp.check(a.declared_at is not null and a.submitted_at is not null, 'declared_at and submitted_at set');
  perform pg_temp.check(a.spectrum_overall = 3 and a.spectrum_highest = 3, 'spectrum stored: overall 3, highest 3');
  perform pg_temp.check(res -> 'answers' -> 'A' ->> 'a_business_name' = 'Kestrel Test Ltd', 'returns Part A answers');
  perform pg_temp.check(res -> 'answers' -> 'E' ->> 'e3_amount' = 'over_2m', 'returns Part E answers (the applicant''s own)');
  perform pg_temp.check(res -> 'answers' -> 'declarations' ->> 'decl_5' = 'true', 'returns the declarations');
  perform pg_temp.check(jsonb_array_length(res -> 'categories') = 5, 'returns all five categories');
  perform pg_temp.check(res #>> '{categories,0,evidence,0,url}' = 'https://example.org/C1', 'returns each category''s evidence');
  perform pg_temp.check(res #>> '{categories,1,star,S}' = 'Situation words.', 'returns the STAR answers');
  perform pg_temp.check(res #>> '{spectrum,positions,C4}' = '3', 'returns each category''s position');
  perform pg_temp.check(res ->> 'submittedAt' is not null and res ->> 'declaredAt' is not null, 'returns the submission and declaration times');
  perform pg_temp.check(not (res -> 'answers' -> 'A') ? 'owner_id' and not res ? 'id', 'returns no ids or internal columns');
end $$;

select pg_temp.check((pg_temp.submit(1) ->> 'reason') = 'no_draft', 'a submitted application cannot be submitted again');

-- =============================================================================
-- Spectrum (PRD 11.1, decision 40): mode over all five categories, entered
-- or not, ties to the lower
-- =============================================================================
create or replace function pg_temp.spectrum(n int, positions int[], skipped text[] default '{}') returns text language plpgsql as $$
declare res jsonb;
begin
  perform pg_temp.new_draft(n);
  update public.application_categories set where_you_stand = positions[substr(category::text, 2)::int]
   where application_id = pg_temp.aid(n);
  update public.application_categories set entered = false where application_id = pg_temp.aid(n) and category::text = any (skipped);
  res := pg_temp.submit(n);
  if not (res ->> 'ok')::boolean then return 'failed: ' || (res -> 'errors')::text; end if;
  return (select spectrum_overall || '/' || spectrum_highest from public.applications where id = pg_temp.aid(n));
end $$;

select pg_temp.check(pg_temp.spectrum(10, '{2,2,4,4,1}') = '2/4', 'ties: 2, 2, 4, 4, 1 gives 2 (the lower of 2 and 4); highest 4');
select pg_temp.check(pg_temp.spectrum(11, '{3,1,4,4,4}', '{C3,C4,C5}') = '4/4', 'categories not entered count too: 3, 1, 4, 4, 4 gives 4 (C3 to C5 not entered)');
select pg_temp.check(pg_temp.spectrum(12, '{4,4,4,4,4}') = '4/4', 'all 4: overall 4');
select pg_temp.check(pg_temp.spectrum(13, '{1,2,3,4,4}') = '4/4', 'a clear mode wins over lower values: 1, 2, 3, 4, 4 gives 4');
select pg_temp.check(pg_temp.spectrum(14, '{1,2,3,4,1}') = '1/4', 'mode 1: 1, 2, 3, 4, 1 gives 1');
select pg_temp.check(pg_temp.spectrum(15, '{2,1,1,1,1}', '{C2,C3,C4,C5}') = '1/2', 'one entered category: still all five count, 2, 1, 1, 1, 1 gives 1; highest 2');
select pg_temp.check(pg_temp.spectrum(16, '{3,3,1,1,4}', '{C3,C4}') = '1/4', 'not entered counts: 3, 3, 1, 1, 4 ties 3 and 1, gives 1; highest 4');
select pg_temp.check(pg_temp.spectrum(18, '{1,1,1,1,4}', '{C5}') = '1/4', 'the highest can be a category not entered: 4 in C5 (not entered)');
do $$
declare res jsonb;
begin
  perform pg_temp.new_draft(19);
  update public.application_categories set entered = false, where_you_stand = 2 where application_id = pg_temp.aid(19) and category = 'C4';
  res := pg_temp.submit(19);
  perform pg_temp.check(res #>> '{spectrum,positions,C4}' = '2' and (res -> 'spectrum' -> 'positions') ?& array['C1','C2','C3','C4','C5'],
    'positions returned for all five categories, a category not entered included');
  perform pg_temp.check(res #>> '{categories,3,entered}' = 'false' and res #>> '{categories,3,whereYouStand}' = '2',
    'a category not entered returns entered false with its Where you stand');
end $$;
select pg_temp.check(pg_temp.spectrum(17, '{1,2,3,4,2}', '{}') = '2/4', 'mode 2 among five: 1, 2, 3, 4, 2 gives 2');
select pg_temp.check(public.spectrum_mode('{1,1,2,2,3,3}') = 1, 'three-way tie gives the lowest');

-- =============================================================================
-- Every required field of Part A, B and the declarations (from form_rules)
-- =============================================================================
do $$
declare f jsonb; n int := 100; res jsonb; sec text; code text; v text;
begin
  for sec in select unnest(array['A', 'B', 'declarations']) loop
    for f in select x from jsonb_array_elements((select rules from public.form_rules) #> array['sections', sec]) x
             where (x ->> 'required')::boolean and not x ? 'requiredWhen' loop
      n := n + 1;
      v := case f ->> 'type' when 'checkbox' then 'false' when 'multiselect' then '''{}''' else 'null' end;
      code := case f ->> 'type' when 'checkbox' then 'must_be_true' when 'multiselect' then 'min_selected' else 'required' end;
      res := pg_temp.try(n, format('update public.applications set %I = %s where id = :app', f ->> 'id', v));
      perform pg_temp.check(pg_temp.has(res, case sec when 'A' then 1 when 'B' then 2 else 10 end, f ->> 'id', code),
        format('%s %s empty: %s', sec, f ->> 'id', code));
    end loop;
  end loop;
end $$;

select pg_temp.check(pg_temp.has(pg_temp.try(150, $$update public.applications set a_business_name = ' ' || chr(160) || ' ' where id = :app$$), 1, 'a_business_name', 'required'),
  'blank text (spaces, no-break space) counts as empty');
select pg_temp.check((pg_temp.try(151, $$update public.applications set a_nominated_by = null where id = :app$$) ->> 'ok')::boolean,
  'optional a_nominated_by may be empty');
select pg_temp.check((pg_temp.try(152, $$update public.applications set decl_case_study = false, decl_updates = false where id = :app$$) ->> 'ok')::boolean,
  'the two optional declarations may be unticked');

-- =============================================================================
-- Word limits: every field with one, at the limit and one over
-- =============================================================================
do $$
declare f jsonb; n int := 200; sec text; lim int; prep text;
begin
  for sec in select unnest(array['A', 'B', 'D']) loop
    for f in select x from jsonb_array_elements((select rules from public.form_rules) #> array['sections', sec]) x where x ? 'wordLimit' loop
      lim := (f ->> 'wordLimit')::int;
      prep := case when f ->> 'id' = 'b3_change' then ', b3_complaint = ''yes''' else '' end;
      n := n + 2;
      perform pg_temp.check((pg_temp.try(n, format('update public.applications set %I = %L%s where id = :app', f ->> 'id', pg_temp.words(lim), prep)) ->> 'ok')::boolean,
        format('%s at %s words: accepted', f ->> 'id', lim));
      perform pg_temp.check(pg_temp.has(pg_temp.try(n + 1, format('update public.applications set %I = %L%s where id = :app', f ->> 'id', pg_temp.words(lim + 1), prep)),
        case sec when 'A' then 1 when 'B' then 2 else 8 end, f ->> 'id', 'word_limit'),
        format('%s at %s words: word_limit', f ->> 'id', lim + 1));
    end loop;
  end loop;
end $$;
select pg_temp.check(pg_temp.has(pg_temp.try(240, format($$update public.applications set a_description = %L where id = :app$$, replace(pg_temp.words(51), ' ', chr(160)))), 1, 'a_description', 'word_limit'),
  'words split by no-break spaces count as separate words (as in the browser)');

-- =============================================================================
-- Part A: email, year, numbers
-- =============================================================================
select pg_temp.check(pg_temp.has(pg_temp.try(300, $$update public.applications set a_contact_email = 'test@example' where id = :app$$), 1, 'a_contact_email', 'email'), 'email without a domain ending: email');
select pg_temp.check((pg_temp.try(301, $$update public.applications set a_contact_email = ' test@example.org ' where id = :app$$) ->> 'ok')::boolean, 'email with spaces around it: accepted (trimmed)');
-- Phone number (decision 51, 20261218130000_phone_number.sql)
select pg_temp.check(pg_temp.has(pg_temp.try(320, $$update public.applications set a_contact_phone = '0123-456 789' where id = :app$$), 1, 'a_contact_phone', 'phone'), 'phone number with a dash: phone');
select pg_temp.check(pg_temp.has(pg_temp.try(321, $$update public.applications set a_contact_phone = '44+20' where id = :app$$), 1, 'a_contact_phone', 'phone'), 'phone number with a + after the start: phone');
select pg_temp.check(pg_temp.has(pg_temp.try(322, $$update public.applications set a_contact_phone = '+' where id = :app$$), 1, 'a_contact_phone', 'phone'), 'phone number with no digit: phone');
select pg_temp.check((pg_temp.try(323, $$update public.applications set a_contact_phone = ' +44 20 7946 0000 ' where id = :app$$) ->> 'ok')::boolean, 'phone number with a leading + and spaces: accepted');
select pg_temp.check(pg_temp.has(pg_temp.try(302, $$update public.applications set a_year_founded = 1799 where id = :app$$), 1, 'a_year_founded', 'min'), 'year founded before 1800: min');
select pg_temp.check(pg_temp.has(pg_temp.try(303, $$update public.applications set a_year_founded = extract(year from now())::int + 1 where id = :app$$), 1, 'a_year_founded', 'max'), 'year founded next year: max');
select pg_temp.check((pg_temp.try(304, $$update public.applications set a_year_founded = extract(year from now())::int where id = :app$$) ->> 'ok')::boolean, 'year founded this year: accepted');
select pg_temp.check(pg_temp.has(pg_temp.try(305, $$update public.applications set a_employees_fte = -1 where id = :app$$), 1, 'a_employees_fte', 'min'), 'negative employees: min');
select pg_temp.check((pg_temp.try(306, $$update public.applications set a_employees_fte = 2.5 where id = :app$$) ->> 'ok')::boolean, 'fractional FTE: accepted');
select pg_temp.check(pg_temp.has(pg_temp.try(307, $$update public.applications set a_turnover_prev12 = -0.01 where id = :app$$), 1, 'a_turnover_prev12', 'min'), 'negative turnover: min');
select pg_temp.check(pg_temp.has(pg_temp.try(308, $$update public.applications set a_eligible = false where id = :app$$), 1, 'a_eligible', 'must_be_true'), 'eligibility not confirmed: must_be_true');

-- Rules the column constraints never let reach the table, checked directly.
select pg_temp.check(public.form_check_field('{"id":"y","type":"year","required":true,"min":1800,"max":"current_year"}', '2015.5', '{}') = 'integer', 'a fractional year: integer');
select pg_temp.check(public.form_check_field('{"id":"s","type":"single_select","required":true,"options":[{"value":"a"}]}', '"b"', '{}') = 'invalid_option', 'an unknown option code: invalid_option');
select pg_temp.check(public.form_check_field('{"id":"m","type":"multiselect","required":true,"options":[{"value":"a"},{"value":"n","exclusive":true}]}', '["a","n"]', '{}') = 'exclusive', '"None" with another tick: exclusive');
select pg_temp.check(public.form_check_field('{"id":"t","type":"text","required":true}', '5', '{}') = 'invalid', 'a number where text belongs: invalid');
select pg_temp.check(public.form_check_field('{"id":"n","type":"number","required":true}', '"5"', '{}') = 'invalid', 'text where a number belongs: invalid');
select pg_temp.check(public.form_check_field('{"id":"c","type":"checkbox","required":true}', '"yes"', '{}') = 'invalid', 'a tick box that is not true/false: invalid');

-- =============================================================================
-- Part B: requiredUnless, requiredWhen and showWhen
-- =============================================================================
select pg_temp.check((pg_temp.try(400, $$update public.applications set b1_risks = '{none_identified}', b2_mitigation = null where id = :app$$) ->> 'ok')::boolean,
  'B1 = only None identified: B2 not required');
select pg_temp.check(pg_temp.has(pg_temp.try(401, $$update public.applications set b1_risks = '{other}', b2_mitigation = null where id = :app$$), 2, 'b2_mitigation', 'required'),
  'B1 with a risk: B2 required');
select pg_temp.check(pg_temp.has(pg_temp.try(402, $$update public.applications set b3_complaint = 'yes', b3_change = null where id = :app$$), 2, 'b3_change', 'required'),
  'B3 = Yes: its follow-up is required');
select pg_temp.check((pg_temp.try(403, $$update public.applications set b3_complaint = 'no', b3_change = null where id = :app$$) ->> 'ok')::boolean,
  'B3 = No: follow-up not required');
select pg_temp.check((pg_temp.try(404, format($$update public.applications set b3_complaint = 'no', b3_change = %L where id = :app$$, pg_temp.words(150))) ->> 'ok')::boolean,
  'B3 = No: a hidden follow-up is not checked (even over the limit)');

-- =============================================================================
-- Part D and E are optional
-- =============================================================================
select pg_temp.check((pg_temp.try(500, $$update public.applications set d_anything_else = null where id = :app; delete from public.application_cpp where application_id = :app$$) ->> 'ok')::boolean,
  'Part D and Part E left blank: accepted');
select pg_temp.check((pg_temp.try(501, $$update public.application_cpp set e2_seek_capital = 'no', e3_amount = 'under_200k' where application_id = :app$$) ->> 'ok')::boolean,
  'E3 is not checked while hidden (E2 = No)');

-- =============================================================================
-- Categories
-- =============================================================================
select pg_temp.check(pg_temp.has(pg_temp.try(600, $$update public.application_categories set figures = figures #- '{C1.2,now}' where application_id = :app and category = 'C1'$$), 3, 'figures.C1.2.now', 'required'),
  'a missing figure: required (figures.C1.2.now)');
select pg_temp.check(pg_temp.has(pg_temp.try(601, $$update public.application_categories set figures = jsonb_set(figures, '{C2.2,now}', '11') where application_id = :app and category = 'C2'$$), 4, 'figures.C2.2.now', 'lte'),
  'of whom above its total: lte');
select pg_temp.check((pg_temp.try(602, $$update public.application_categories set figures = jsonb_set(figures, '{C2.2,now}', '10') where application_id = :app and category = 'C2'$$) ->> 'ok')::boolean,
  'of whom equal to its total: accepted');
select pg_temp.check(pg_temp.has(pg_temp.try(603, $$update public.application_categories set figures = jsonb_set(figures, '{C1.1,ago_36m}', '100.5') where application_id = :app and category = 'C1'$$), 3, 'figures.C1.1.ago_36m', 'max'),
  'a percentage over 100: max');
select pg_temp.check(pg_temp.has(pg_temp.try(604, $$update public.application_categories set figures = jsonb_set(figures, '{C4.1,now}', '-1') where application_id = :app and category = 'C4'$$), 6, 'figures.C4.1.now', 'min'),
  'a negative count: min');
select pg_temp.check((pg_temp.try(605, $$update public.application_categories set figures = jsonb_set(jsonb_set(figures, '{C3.3,now}', '-12.5'), '{C3.3,ago_36m}', 'null') where application_id = :app and category = 'C3'$$) ->> 'ok')::boolean,
  'C3.3 gender pay gap negative, and blank 36 months ago: accepted');
select pg_temp.check((pg_temp.try(606, $$update public.application_categories set figures = figures - 'C3.3' where application_id = :app and category = 'C3'$$) ->> 'ok')::boolean,
  'C3.3 left out entirely: accepted (optional)');
select pg_temp.check((pg_temp.try(607, $$update public.application_categories set figures = figures - 'C5.3' where application_id = :app and category = 'C5'$$) ->> 'ok')::boolean,
  'C5.3 left blank: accepted (optional)');
select pg_temp.check(pg_temp.has(pg_temp.try(608, $$update public.application_categories set figures = jsonb_set(figures, '{C3.3,now}', '101') where application_id = :app and category = 'C3'$$), 5, 'figures.C3.3.now', 'max'),
  'C3.3 over 100: max');
select pg_temp.check(pg_temp.has(pg_temp.try(609, $$update public.application_categories set applies = '{}' where application_id = :app and category = 'C2'$$), 4, 'applies', 'min_selected'),
  'What applies to you, nothing ticked: min_selected');
select pg_temp.check((pg_temp.try(610, $$update public.application_categories set applies = '{none_of_these}' where application_id = :app and category = 'C2'$$) ->> 'ok')::boolean,
  'None of these alone: accepted');
select pg_temp.check(pg_temp.has(pg_temp.try(611, $$update public.application_categories set where_you_stand = null where application_id = :app and category = 'C5'$$), 7, 'where_you_stand', 'required'),
  'Where you stand not chosen: required');
select pg_temp.check(pg_temp.has(pg_temp.try(612, $$update public.application_categories set star_action = '' where application_id = :app and category = 'C1'$$), 3, 'star_action', 'required'),
  'a STAR step empty: required');
select pg_temp.check(pg_temp.has(pg_temp.try(613, format($$update public.application_categories set star_result = %L where application_id = :app and category = 'C4'$$, pg_temp.words(101))), 6, 'star_result', 'word_limit'),
  'a STAR step over 100 words: word_limit');
select pg_temp.check((pg_temp.try(614, format($$update public.application_categories set star_result = %L where application_id = :app and category = 'C4'$$, pg_temp.words(100))) ->> 'ok')::boolean,
  'a STAR step at 100 words: accepted');
select pg_temp.check(pg_temp.has(pg_temp.try(615, $$delete from public.evidence_items where application_id = :app and category = 'C3'$$), 5, 'evidence_count', 'min_items'),
  'an entered category without evidence: min_items');

-- Entry (PRD 5.2) and Where you stand in every category (decision 40)
select pg_temp.check((pg_temp.try(620, $$update public.application_categories set entered = false, applies = '{}', figures = '{}', star_task = null where application_id = :app and category <> 'C2';
                                       delete from public.evidence_items where application_id = :app and category <> 'C2'$$) ->> 'ok')::boolean,
  'one entered category is enough; the others are checked on Where you stand only');
do $$
declare res jsonb := pg_temp.try(623, $q$update public.application_categories set entered = false, where_you_stand = null, figures = '{}' where application_id = :app and category in ('C3', 'C5')$q$);
begin
  perform pg_temp.check(pg_temp.has(res, 5, 'where_you_stand', 'required') and pg_temp.has(res, 7, 'where_you_stand', 'required'),
    'a category not entered without Where you stand: required, under its own step');
  perform pg_temp.check(jsonb_array_length(res -> 'errors') = 2, 'and nothing else of it is checked (its figures are empty)');
  perform pg_temp.check((select attention_steps from public.applications where id = pg_temp.aid(623)) = '{5,7}', 'those steps show Needs attention');
end $$;
select pg_temp.check(pg_temp.has(pg_temp.try(621, $$update public.application_categories set entered = false where application_id = :app$$), 11, 'categories', 'categories_count'),
  'no category entered: categories_count');
do $$
declare res jsonb := pg_temp.try(622, $q$delete from public.application_categories where application_id = :app and category = 'C4'$q$);
begin
  perform pg_temp.check(pg_temp.has(res, 6, 'where_you_stand', 'required') and pg_temp.has(res, 6, 'figures.C4.1.now', 'required'),
    'a category never opened counts as entered (default Yes) and must be answered');
end $$;

-- =============================================================================
-- A failed submit changes nothing but Needs attention
-- =============================================================================
do $$
declare res jsonb; a public.applications;
begin
  res := pg_temp.try(700, $q$update public.applications set a_website = null, decl_3 = false, attention_steps = '{4}' where id = :app;
                           update public.application_categories set where_you_stand = null where application_id = :app and category = 'C3'$q$);
  select * into a from public.applications where id = pg_temp.aid(700);
  perform pg_temp.check(not (res ->> 'ok')::boolean and res -> 'steps' = '[1, 5, 10]', 'a failed submit returns the failing steps: 1, 5, 10');
  perform pg_temp.check(jsonb_array_length(res -> 'errors') = 3, 'and exactly the three errors');
  perform pg_temp.check(a.attention_steps = '{1,4,5,10}', 'the failing steps join attention_steps (Needs attention), keeping the others');
  perform pg_temp.check(a.status = 'draft' and a.owner_id = pg_temp.uid(700), 'the draft stays a draft, still owned');
  perform pg_temp.check(a.declared_at is null and a.spectrum_overall is null and a.submitted_at is null, 'no declaration time, spectrum or submission time');
  perform pg_temp.check(exists (select 1 from auth.users where id = pg_temp.uid(700)), 'the applicant is not deleted');
end $$;
select pg_temp.check((select attention_steps from public.applications where id = pg_temp.aid(621)) = '{}',
  'categories_count marks no step (Review is not a step to fix)');

-- =============================================================================
-- Access
-- =============================================================================
create or replace function pg_temp.as_user(u uuid, sql text) returns text language plpgsql as $$
declare v text;
begin
  perform set_config('request.jwt.claim.sub', coalesce(u::text, ''), true);
  execute 'set local role ' || case when u is null then 'anon' else 'authenticated' end;
  begin
    execute sql into v;
    execute 'reset role';
    return coalesce(v, 'ok');
  exception when others then
    execute 'reset role';
    return 'error: ' || sqlerrm;
  end;
end $$;

select pg_temp.new_draft(800);
insert into auth.users (id, is_anonymous) values (pg_temp.uid(801), true);
select pg_temp.check(pg_temp.as_user(null, 'select public.submit_application()::text') like '%permission denied%', 'anon cannot call submit');
select pg_temp.check(pg_temp.as_user(pg_temp.uid(801), 'select public.submit_application() ->> ''reason''') = 'no_draft', 'another user (no draft) submits nothing');
select pg_temp.check((select status from public.applications where id = pg_temp.aid(800)) = 'draft', 'someone else''s draft is untouched');
select pg_temp.check(pg_temp.as_user(pg_temp.uid(800), format('update public.applications set spectrum_overall = 4 where id = %L', pg_temp.aid(800))) like '%permission denied%',
  'the applicant cannot write the spectrum');
select pg_temp.check(pg_temp.as_user(pg_temp.uid(800), format('update public.applications set declared_at = now() where id = %L', pg_temp.aid(800))) like '%permission denied%',
  'the applicant cannot write declared_at');
select pg_temp.check(pg_temp.as_user(pg_temp.uid(800), format('update public.applications set status = ''submitted'' where id = %L', pg_temp.aid(800))) like '%permission denied%',
  'the applicant cannot set the status directly');
select pg_temp.check(pg_temp.as_user(pg_temp.uid(800), 'select rules::text from public.form_rules') like '%permission denied%', 'the applicant cannot read form_rules');
select pg_temp.check(pg_temp.as_user(pg_temp.uid(800), 'select public.form_check_field(''{}'', null, ''{}'')') like '%permission denied%', 'the validation helpers are not callable by applicants');
select pg_temp.check(pg_temp.as_user(pg_temp.uid(800), 'select public.spectrum_mode(''{1}'')::text') like '%permission denied%', 'the spectrum helper is not callable by applicants');

rollback;
