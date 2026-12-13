-- =============================================================================
-- UK Gender Smart 100: application answers (PRD 6, 7)
--
--   * Part A, B and D answers and the declarations, as columns on applications
--   * application_categories: one row per category (C1 to C5)
--   * application_cpp: Part E (Capital Pathways Programme), restricted
--
-- What the database enforces here, whatever the client sends:
--   * applicants change answers only on their own drafts, and only the answer
--     columns (column-level grants). status, owner_id, submitted_at and
--     declared_at are never client-writable.
--   * values that are never valid in any state: unknown option codes, "None"
--     ticked with other options, "Where you stand" outside 1 to 4, a malformed
--     figures object, oversized text.
--
-- What it deliberately does NOT enforce on drafts: required fields, number
-- ranges, "of whom" <= total, word limits. A draft may be incomplete or
-- mid-edit, and saving must never fail (PRD 5.1, 5.7). Those rules live in the
-- Zod schemas generated from docs/form-content.json, and the submit function
-- (later migration) re-checks them before an application can be submitted.
--
-- Option codes below must match docs/form-content.json. A Vitest test
-- (src/lib/validation/migration-codes.test.ts) checks that they do.
--
-- Not covered here (later migrations): submit function, stored spectrum
-- result, reviewer and investment-team roles and policies.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Part A, B, D and declarations on applications
-- -----------------------------------------------------------------------------
alter table public.applications
  -- Part A: About your business
  add column a_business_name    text,
  add column a_company_number   text,
  add column a_website          text,
  add column a_year_founded     int,
  add column a_sector           text,
  add column a_employees_fte    numeric(9, 2),
  add column a_turnover_last12  numeric(15, 2),
  add column a_turnover_prev12  numeric(15, 2),
  add column a_description      text,
  add column a_contact_name     text,
  add column a_contact_role     text,
  add column a_contact_email    text,
  add column a_contact_phone    text,
  add column a_nominated_by     text,
  add column a_eligible         boolean not null default false,
  -- Part B: Risk check
  add column b1_risks           text[]  not null default '{}',
  add column b2_mitigation      text,
  add column b3_complaint       text,
  add column b3_change          text,
  -- Part D: Anything else
  add column d_anything_else    text,
  -- Declarations and consent (PRD 6.11)
  add column decl_1             boolean not null default false,
  add column decl_2             boolean not null default false,
  add column decl_3             boolean not null default false,
  add column decl_4             boolean not null default false,
  add column decl_5             boolean not null default false,
  add column decl_case_study    boolean not null default false,
  add column decl_updates       boolean not null default false,
  -- Audit trail: set by the submit function only, never by the client.
  add column declared_at        timestamptz;

alter table public.applications
  add constraint applications_a_sector_code check (
    a_sector is null or a_sector = any (array[
      'clean_energy_and_climate', 'digital_and_technology', 'consumer_goods',
      'essential_goods_and_services', 'other'])
  ),
  add constraint applications_b1_risks_codes check (
    b1_risks <@ array[
      'pay_and_progression', 'health_safety_or_harassment', 'working_hours_or_insecure_contracts',
      'product_safety_pricing_or_marketing', 'data_or_algorithmic_bias',
      'labour_conditions_in_our_supply_chain', 'other', 'none_identified']::text[]
  ),
  -- PRD 5.5: "None identified" is exclusive.
  add constraint applications_b1_risks_none_exclusive check (
    not ('none_identified' = any (b1_risks) and cardinality(b1_risks) > 1)
  ),
  add constraint applications_b3_complaint_code check (
    b3_complaint is null or b3_complaint = any (array['yes', 'no'])
  ),
  -- Abuse guard only. Word limits are checked by validation, not here.
  add constraint applications_text_lengths check (
        coalesce(length(a_business_name), 0)  <= 300
    and coalesce(length(a_company_number), 0) <= 50
    and coalesce(length(a_website), 0)        <= 2048
    and coalesce(length(a_description), 0)    <= 5000
    and coalesce(length(a_contact_name), 0)   <= 300
    and coalesce(length(a_contact_role), 0)   <= 300
    and coalesce(length(a_contact_email), 0)  <= 320
    and coalesce(length(a_contact_phone), 0)  <= 50
    and coalesce(length(a_nominated_by), 0)   <= 300
    and coalesce(length(b2_mitigation), 0)    <= 5000
    and coalesce(length(b3_change), 0)        <= 5000
    and coalesce(length(d_anything_else), 0)  <= 5000
  );

-- Applicants may update their own draft's answer columns, and nothing else.
-- (status changes only through the submit function; see the earlier migration.)
create policy "applicants update own draft"
  on public.applications for update to authenticated
  using (owner_id = auth.uid() and status = 'draft')
  with check (owner_id = auth.uid() and status = 'draft');

-- Replace the table-wide INSERT grant with a column list, so a new draft
-- cannot be created with status, submitted_at or declared_at set.
-- owner_id is filled by its default (auth.uid()) and checked by the policy.
revoke insert on public.applications from authenticated;
grant insert (
  id,
  a_business_name, a_company_number, a_website, a_year_founded, a_sector,
  a_employees_fte, a_turnover_last12, a_turnover_prev12, a_description,
  a_contact_name, a_contact_role, a_contact_email, a_contact_phone,
  a_nominated_by, a_eligible,
  b1_risks, b2_mitigation, b3_complaint, b3_change,
  d_anything_else,
  decl_1, decl_2, decl_3, decl_4, decl_5, decl_case_study, decl_updates
) on public.applications to authenticated;

grant update (
  a_business_name, a_company_number, a_website, a_year_founded, a_sector,
  a_employees_fte, a_turnover_last12, a_turnover_prev12, a_description,
  a_contact_name, a_contact_role, a_contact_email, a_contact_phone,
  a_nominated_by, a_eligible,
  b1_risks, b2_mitigation, b3_complaint, b3_change,
  d_anything_else,
  decl_1, decl_2, decl_3, decl_4, decl_5, decl_case_study, decl_updates
) on public.applications to authenticated;

-- -----------------------------------------------------------------------------
-- Figures shape check (facts and figures, PRD 6.3, 7)
-- figures = { "C2.1": { "ago_36m": 6, "now": 6 }, ... }
-- Keys must be this category's question codes; each value an object with only
-- "ago_36m" and "now", each a number or null. Ranges are checked by
-- validation, not here (a draft may be mid-edit).
-- -----------------------------------------------------------------------------
create or replace function public.category_figures_shape_ok(p_category public.category_code, p_figures jsonb)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select jsonb_typeof(p_figures) = 'object'
    and not exists (
      select 1
      from jsonb_each(p_figures) as f (code, cols)
      where f.code <> all (case p_category
              when 'C1' then array['C1.1', 'C1.2', 'C1.3']
              when 'C2' then array['C2.1', 'C2.2', 'C2.3', 'C2.4']
              when 'C3' then array['C3.1', 'C3.2', 'C3.3']
              when 'C4' then array['C4.1', 'C4.2']
              when 'C5' then array['C5.1', 'C5.2', 'C5.3']
            end)
         or jsonb_typeof(f.cols) <> 'object'
         or exists (
              select 1 from jsonb_each(f.cols) as c (col, val)
              where c.col not in ('ago_36m', 'now')
                 or jsonb_typeof(c.val) not in ('number', 'null')
            )
    )
$$;

-- -----------------------------------------------------------------------------
-- application_categories: one row per category
-- -----------------------------------------------------------------------------
create table public.application_categories (
  application_id  uuid not null references public.applications (id) on delete cascade,
  category        public.category_code not null,
  entered         boolean not null default true,   -- PRD 5.2: default Yes
  figures         jsonb   not null default '{}',
  applies         text[]  not null default '{}',
  where_you_stand smallint,                        -- 1 to 4; drives the spectrum (PRD 11.1)
  star_situation  text,
  star_task       text,
  star_action     text,
  star_result     text,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  primary key (application_id, category),

  constraint application_categories_figures_shape check (
    public.category_figures_shape_ok(category, figures)
  ),
  constraint application_categories_applies_codes check (
    applies <@ (case category
      when 'C1' then array[
        'gave_equity_or_options_to_women', 'changed_founder_or_shareholder_agreements_to_pro',
        'brought_in_a_woman_co_founder_or_investor', 'opened_an_ownership_scheme_to_all_staff',
        'none_of_these']
      when 'C2' then array[
        'published_promotion_criteria', 'started_sponsorship_or_mentoring_for_women',
        'ran_a_leadership_development_programme', 'used_targeted_recruitment_or_mixed_shortlists',
        'appointed_women_to_the_board_or_an_advisory_body', 'none_of_these']
      when 'C3' then array[
        'gender_pay_gap_or_a_pay_equity_review', 'promotion_rates_by_gender', 'retention_by_gender',
        'take_up_of_flexible_or_hybrid_working', 'parental_or_caring_leave_beyond_the_statutory_mi',
        'access_to_training_by_gender', 'reporting_of_harassment_or_safety_concerns', 'none_of_these']
      when 'C4' then array[
        'designed_for_women_or_girls', 'improve_their_health_safety_income_or_time',
        'lower_the_cost_of_or_other_barriers_to_access_fo', 'used_mainly_by_women', 'none_of_these']
      when 'C5' then array[
        'faster_payment_terms_for_women_owned_suppliers', 'supplier_development_or_capacity_building',
        'inclusive_tendering', 'collect_supplier_diversity_data',
        'a_supplier_code_of_conduct_that_covers_gender', 'none_of_these']
    end)::text[]
  ),
  -- PRD 5.5: "None of these" is exclusive.
  constraint application_categories_applies_none_exclusive check (
    not ('none_of_these' = any (applies) and cardinality(applies) > 1)
  ),
  constraint application_categories_where_you_stand_range check (
    where_you_stand is null or where_you_stand between 1 and 4
  ),
  constraint application_categories_text_lengths check (
        coalesce(length(star_situation), 0) <= 5000
    and coalesce(length(star_task), 0)      <= 5000
    and coalesce(length(star_action), 0)    <= 5000
    and coalesce(length(star_result), 0)    <= 5000
  )
);

create trigger application_categories_touch_updated_at
  before update on public.application_categories
  for each row execute function public.touch_updated_at();

-- Any category change counts as activity on the draft (48-hour expiry, PRD 5.7).
-- touch_application_from_evidence() only reads application_id, so it serves
-- any child table of applications.
create trigger application_categories_touch_application
  after insert or update or delete on public.application_categories
  for each row execute function public.touch_application_from_evidence();

alter table public.application_categories enable row level security;

create policy "applicants read own categories"
  on public.application_categories for select to authenticated
  using (exists (
    select 1 from public.applications a
    where a.id = application_categories.application_id and a.owner_id = auth.uid()
  ));

create policy "applicants add categories to own draft"
  on public.application_categories for insert to authenticated
  with check (exists (
    select 1 from public.applications a
    where a.id = application_categories.application_id
      and a.owner_id = auth.uid()
      and a.status = 'draft'
  ));

create policy "applicants update categories on own draft"
  on public.application_categories for update to authenticated
  using (exists (
    select 1 from public.applications a
    where a.id = application_categories.application_id
      and a.owner_id = auth.uid()
      and a.status = 'draft'
  ))
  with check (exists (
    select 1 from public.applications a
    where a.id = application_categories.application_id
      and a.owner_id = auth.uid()
      and a.status = 'draft'
  ));

-- No DELETE: skipping a category sets entered = false (PRD 5.2), keeping its
-- answers in case the applicant re-enters it. Rows go with the application.
grant select on public.application_categories to authenticated;
grant insert (application_id, category, entered, figures, applies, where_you_stand,
              star_situation, star_task, star_action, star_result)
  on public.application_categories to authenticated;
grant update (entered, figures, applies, where_you_stand,
              star_situation, star_task, star_action, star_result)
  on public.application_categories to authenticated;

-- -----------------------------------------------------------------------------
-- application_cpp: Part E (Capital Pathways Programme)
--
-- RESTRICTED (PRD 6.10, 11.4): reviewers must never be able to read it.
-- Only the applicant, on their own draft, has any policy here. There is
-- deliberately no reviewer policy, now or later. Investment-team access,
-- after the list is final, comes in its own migration with its own role.
-- -----------------------------------------------------------------------------
create table public.application_cpp (
  application_id  uuid primary key references public.applications (id) on delete cascade,
  e1_join_cpp     text,
  e2_seek_capital text,
  e3_amount       text,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),

  constraint application_cpp_e1_code check (
    e1_join_cpp is null or e1_join_cpp = any (array['yes', 'no'])
  ),
  constraint application_cpp_e2_code check (
    e2_seek_capital is null or e2_seek_capital = any (array['yes', 'no', 'not_sure'])
  ),
  constraint application_cpp_e3_code check (
    e3_amount is null or e3_amount = any (array['under_200k', '200k_to_2m', 'over_2m'])
  )
);

create trigger application_cpp_touch_updated_at
  before update on public.application_cpp
  for each row execute function public.touch_updated_at();

create trigger application_cpp_touch_application
  after insert or update or delete on public.application_cpp
  for each row execute function public.touch_application_from_evidence();

alter table public.application_cpp enable row level security;

create policy "applicants read own cpp answers"
  on public.application_cpp for select to authenticated
  using (exists (
    select 1 from public.applications a
    where a.id = application_cpp.application_id and a.owner_id = auth.uid()
  ));

create policy "applicants add cpp answers to own draft"
  on public.application_cpp for insert to authenticated
  with check (exists (
    select 1 from public.applications a
    where a.id = application_cpp.application_id
      and a.owner_id = auth.uid()
      and a.status = 'draft'
  ));

create policy "applicants update cpp answers on own draft"
  on public.application_cpp for update to authenticated
  using (exists (
    select 1 from public.applications a
    where a.id = application_cpp.application_id
      and a.owner_id = auth.uid()
      and a.status = 'draft'
  ))
  with check (exists (
    select 1 from public.applications a
    where a.id = application_cpp.application_id
      and a.owner_id = auth.uid()
      and a.status = 'draft'
  ));

grant select on public.application_cpp to authenticated;
grant insert (application_id, e1_join_cpp, e2_seek_capital, e3_amount)
  on public.application_cpp to authenticated;
grant update (e1_join_cpp, e2_seek_capital, e3_amount)
  on public.application_cpp to authenticated;

-- category_figures_shape_ok() keeps its default EXECUTE grant: the check
-- constraint runs it as whoever writes the row, and it is a pure function.
