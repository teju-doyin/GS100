-- =============================================================================
-- UK Gender Smart 100: submit (PRD 4.3, 5.8, 11.1)
--
-- public.submit_application(), called by the applicant from Review:
--   1. finds the caller's draft (auth.uid()) and locks it
--   2. re-validates everything, mirroring the shared Zod schemas
--      (src/lib/validation): the same rules, read from public.form_rules,
--      checked by SQL ports of checkField and checkFigures
--   3. requires 1 to 5 entered categories, at least one evidence item in
--      each entered category, and the five required declarations
--   4. on failure: records the failing steps in attention_steps (so they
--      show Needs attention) and returns the errors; nothing else changes
--   5. on success: sets declared_at, calculates and stores the spectrum,
--      sets status = 'submitted' (the existing triggers then set
--      submitted_at, detach the application and delete the anonymous user)
--      and returns everything the confirmation page and report need
--
-- A category with no saved row counts as entered: the "Are you entering
-- this category?" default is Yes (PRD 5.2). Not entered = entered is false.
--
-- Spectrum (PRD 11.1): overall = the mode of where_you_stand across entered
-- categories, ties to the lower position; highest = the highest position.
-- Calculated once here and stored; nothing recalculates it.
--
-- public.form_rules holds the rules extracted from docs/form-content.json by
-- scripts/form-rules.mjs. A Vitest test checks this copy against the JSON;
-- when the rules change, a new migration updates the row.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Stored result (written by submit_application only: no grants)
-- -----------------------------------------------------------------------------
alter table public.applications
  add column spectrum_overall smallint
    constraint applications_spectrum_overall_range check (spectrum_overall between 1 and 4),
  add column spectrum_highest smallint
    constraint applications_spectrum_highest_range check (spectrum_highest between 1 and 4);

comment on column public.applications.spectrum_overall is
  'Gender spectrum position 1-4: mode of where_you_stand over entered categories, ties to the lower (PRD 11.1). Set on submit.';
comment on column public.applications.spectrum_highest is
  'Highest where_you_stand over entered categories (PRD 11.1). Set on submit.';

-- -----------------------------------------------------------------------------
-- The form's rules. Read only by the submit function (security definer).
-- -----------------------------------------------------------------------------
create table public.form_rules (
  id         boolean primary key default true constraint form_rules_single_row check (id),
  rules      jsonb not null,
  updated_at timestamptz not null default now()
);
alter table public.form_rules enable row level security;
-- No policies and no grants: applicants and reviewers never read it directly.
revoke all on public.form_rules from public, anon, authenticated;

insert into public.form_rules (id, rules) values (true, $rules$
{
  "version": "0.3",
  "steps": {
    "A": 1,
    "B": 2,
    "C1": 3,
    "C2": 4,
    "C3": 5,
    "C4": 6,
    "C5": 7,
    "D": 8,
    "E": 9,
    "declarations": 10,
    "review": 11
  },
  "sections": {
    "A": [
      {
        "id": "a_business_name",
        "type": "text",
        "required": true
      },
      {
        "id": "a_company_number",
        "type": "text",
        "required": true
      },
      {
        "id": "a_website",
        "type": "text",
        "required": true
      },
      {
        "id": "a_year_founded",
        "type": "year",
        "required": true,
        "min": 1800,
        "max": "current_year"
      },
      {
        "id": "a_sector",
        "type": "single_select",
        "required": true,
        "options": [
          {
            "value": "clean_energy_and_climate"
          },
          {
            "value": "digital_and_technology"
          },
          {
            "value": "consumer_goods"
          },
          {
            "value": "essential_goods_and_services"
          },
          {
            "value": "other"
          }
        ]
      },
      {
        "id": "a_employees_fte",
        "type": "number",
        "required": true,
        "min": 0
      },
      {
        "id": "a_turnover_last12",
        "type": "currency_gbp",
        "required": true,
        "min": 0
      },
      {
        "id": "a_turnover_prev12",
        "type": "currency_gbp",
        "required": true,
        "min": 0
      },
      {
        "id": "a_description",
        "type": "textarea",
        "required": true,
        "wordLimit": 50
      },
      {
        "id": "a_contact_name",
        "type": "text",
        "required": true
      },
      {
        "id": "a_contact_role",
        "type": "text",
        "required": true
      },
      {
        "id": "a_contact_email",
        "type": "email",
        "required": true
      },
      {
        "id": "a_contact_phone",
        "type": "tel",
        "required": true
      },
      {
        "id": "a_nominated_by",
        "type": "text",
        "required": false
      },
      {
        "id": "a_eligible",
        "type": "checkbox",
        "required": true
      }
    ],
    "B": [
      {
        "id": "b1_risks",
        "type": "multiselect",
        "required": true,
        "options": [
          {
            "value": "pay_and_progression"
          },
          {
            "value": "health_safety_or_harassment"
          },
          {
            "value": "working_hours_or_insecure_contracts"
          },
          {
            "value": "product_safety_pricing_or_marketing"
          },
          {
            "value": "data_or_algorithmic_bias"
          },
          {
            "value": "labour_conditions_in_our_supply_chain"
          },
          {
            "value": "other"
          },
          {
            "value": "none_identified",
            "exclusive": true
          }
        ],
        "minSelected": 1
      },
      {
        "id": "b2_mitigation",
        "type": "textarea",
        "required": true,
        "wordLimit": 100,
        "requiredUnless": {
          "field": "b1_risks",
          "equalsOnly": [
            "none_identified"
          ]
        }
      },
      {
        "id": "b3_complaint",
        "type": "single_select",
        "required": true,
        "options": [
          {
            "value": "yes"
          },
          {
            "value": "no"
          }
        ]
      },
      {
        "id": "b3_change",
        "type": "textarea",
        "wordLimit": 100,
        "showWhen": {
          "field": "b3_complaint",
          "equals": "yes"
        },
        "requiredWhen": {
          "field": "b3_complaint",
          "equals": "yes"
        }
      }
    ],
    "D": [
      {
        "id": "d_anything_else",
        "type": "textarea",
        "required": false,
        "wordLimit": 100
      }
    ],
    "E": [
      {
        "id": "e1_join_cpp",
        "type": "single_select",
        "required": false,
        "options": [
          {
            "value": "yes"
          },
          {
            "value": "no"
          }
        ]
      },
      {
        "id": "e2_seek_capital",
        "type": "single_select",
        "required": false,
        "options": [
          {
            "value": "yes"
          },
          {
            "value": "no"
          },
          {
            "value": "not_sure"
          }
        ]
      },
      {
        "id": "e3_amount",
        "type": "single_select",
        "required": false,
        "options": [
          {
            "value": "under_200k"
          },
          {
            "value": "200k_to_2m"
          },
          {
            "value": "over_2m"
          }
        ],
        "showWhen": {
          "field": "e2_seek_capital",
          "equals": "yes"
        }
      }
    ],
    "declarations": [
      {
        "id": "decl_1",
        "type": "checkbox",
        "required": true
      },
      {
        "id": "decl_2",
        "type": "checkbox",
        "required": true
      },
      {
        "id": "decl_3",
        "type": "checkbox",
        "required": true
      },
      {
        "id": "decl_4",
        "type": "checkbox",
        "required": true
      },
      {
        "id": "decl_5",
        "type": "checkbox",
        "required": true
      },
      {
        "id": "decl_case_study",
        "type": "checkbox",
        "required": false
      },
      {
        "id": "decl_updates",
        "type": "checkbox",
        "required": false
      }
    ]
  },
  "categories": {
    "C1": {
      "facts": [
        {
          "id": "c1_fig_1",
          "type": "percentage",
          "required": true,
          "min": 0,
          "max": 100,
          "code": "C1.1",
          "columns": [
            "ago_36m",
            "now"
          ]
        },
        {
          "id": "c1_fig_2",
          "type": "number",
          "required": true,
          "min": 0,
          "code": "C1.2",
          "columns": [
            "ago_36m",
            "now"
          ]
        },
        {
          "id": "c1_fig_3",
          "type": "number",
          "required": true,
          "min": 0,
          "code": "C1.3",
          "columns": [
            "ago_36m",
            "now"
          ],
          "lte": "C1.2"
        }
      ],
      "applies": {
        "id": "c1_applies",
        "type": "multiselect",
        "required": true,
        "options": [
          {
            "value": "gave_equity_or_options_to_women"
          },
          {
            "value": "changed_founder_or_shareholder_agreements_to_pro"
          },
          {
            "value": "brought_in_a_woman_co_founder_or_investor"
          },
          {
            "value": "opened_an_ownership_scheme_to_all_staff"
          },
          {
            "value": "none_of_these",
            "exclusive": true
          }
        ],
        "minSelected": 1,
        "column": "applies"
      },
      "stand": {
        "id": "c1_where_you_stand",
        "type": "single_select",
        "required": true,
        "options": [
          {
            "value": 1
          },
          {
            "value": 2
          },
          {
            "value": 3
          },
          {
            "value": 4
          }
        ],
        "column": "where_you_stand"
      },
      "star": [
        {
          "id": "c1_star_s",
          "type": "textarea",
          "required": true,
          "wordLimit": 100,
          "column": "star_situation"
        },
        {
          "id": "c1_star_t",
          "type": "textarea",
          "required": true,
          "wordLimit": 100,
          "column": "star_task"
        },
        {
          "id": "c1_star_a",
          "type": "textarea",
          "required": true,
          "wordLimit": 100,
          "column": "star_action"
        },
        {
          "id": "c1_star_r",
          "type": "textarea",
          "required": true,
          "wordLimit": 100,
          "column": "star_result"
        }
      ],
      "evidence": {
        "minItems": 1
      }
    },
    "C2": {
      "facts": [
        {
          "id": "c2_fig_1",
          "type": "number",
          "required": true,
          "min": 0,
          "code": "C2.1",
          "columns": [
            "ago_36m",
            "now"
          ]
        },
        {
          "id": "c2_fig_2",
          "type": "number",
          "required": true,
          "min": 0,
          "code": "C2.2",
          "columns": [
            "ago_36m",
            "now"
          ],
          "lte": "C2.1"
        },
        {
          "id": "c2_fig_3",
          "type": "number",
          "required": true,
          "min": 0,
          "code": "C2.3",
          "columns": [
            "ago_36m",
            "now"
          ]
        },
        {
          "id": "c2_fig_4",
          "type": "number",
          "required": true,
          "min": 0,
          "code": "C2.4",
          "columns": [
            "ago_36m",
            "now"
          ],
          "lte": "C2.3"
        }
      ],
      "applies": {
        "id": "c2_applies",
        "type": "multiselect",
        "required": true,
        "options": [
          {
            "value": "published_promotion_criteria"
          },
          {
            "value": "started_sponsorship_or_mentoring_for_women"
          },
          {
            "value": "ran_a_leadership_development_programme"
          },
          {
            "value": "used_targeted_recruitment_or_mixed_shortlists"
          },
          {
            "value": "appointed_women_to_the_board_or_an_advisory_body"
          },
          {
            "value": "none_of_these",
            "exclusive": true
          }
        ],
        "minSelected": 1,
        "column": "applies"
      },
      "stand": {
        "id": "c2_where_you_stand",
        "type": "single_select",
        "required": true,
        "options": [
          {
            "value": 1
          },
          {
            "value": 2
          },
          {
            "value": 3
          },
          {
            "value": 4
          }
        ],
        "column": "where_you_stand"
      },
      "star": [
        {
          "id": "c2_star_s",
          "type": "textarea",
          "required": true,
          "wordLimit": 100,
          "column": "star_situation"
        },
        {
          "id": "c2_star_t",
          "type": "textarea",
          "required": true,
          "wordLimit": 100,
          "column": "star_task"
        },
        {
          "id": "c2_star_a",
          "type": "textarea",
          "required": true,
          "wordLimit": 100,
          "column": "star_action"
        },
        {
          "id": "c2_star_r",
          "type": "textarea",
          "required": true,
          "wordLimit": 100,
          "column": "star_result"
        }
      ],
      "evidence": {
        "minItems": 1
      }
    },
    "C3": {
      "facts": [
        {
          "id": "c3_fig_1",
          "type": "number",
          "required": true,
          "min": 0,
          "code": "C3.1",
          "columns": [
            "ago_36m",
            "now"
          ]
        },
        {
          "id": "c3_fig_2",
          "type": "number",
          "required": true,
          "min": 0,
          "code": "C3.2",
          "columns": [
            "ago_36m",
            "now"
          ],
          "lte": "C3.1"
        },
        {
          "id": "c3_fig_3",
          "type": "percentage",
          "required": false,
          "min": null,
          "max": 100,
          "code": "C3.3",
          "columns": [
            "ago_36m",
            "now"
          ]
        }
      ],
      "applies": {
        "id": "c3_applies",
        "type": "multiselect",
        "required": true,
        "options": [
          {
            "value": "gender_pay_gap_or_a_pay_equity_review"
          },
          {
            "value": "promotion_rates_by_gender"
          },
          {
            "value": "retention_by_gender"
          },
          {
            "value": "take_up_of_flexible_or_hybrid_working"
          },
          {
            "value": "parental_or_caring_leave_beyond_the_statutory_mi"
          },
          {
            "value": "access_to_training_by_gender"
          },
          {
            "value": "reporting_of_harassment_or_safety_concerns"
          },
          {
            "value": "none_of_these",
            "exclusive": true
          }
        ],
        "minSelected": 1,
        "column": "applies"
      },
      "stand": {
        "id": "c3_where_you_stand",
        "type": "single_select",
        "required": true,
        "options": [
          {
            "value": 1
          },
          {
            "value": 2
          },
          {
            "value": 3
          },
          {
            "value": 4
          }
        ],
        "column": "where_you_stand"
      },
      "star": [
        {
          "id": "c3_star_s",
          "type": "textarea",
          "required": true,
          "wordLimit": 100,
          "column": "star_situation"
        },
        {
          "id": "c3_star_t",
          "type": "textarea",
          "required": true,
          "wordLimit": 100,
          "column": "star_task"
        },
        {
          "id": "c3_star_a",
          "type": "textarea",
          "required": true,
          "wordLimit": 100,
          "column": "star_action"
        },
        {
          "id": "c3_star_r",
          "type": "textarea",
          "required": true,
          "wordLimit": 100,
          "column": "star_result"
        }
      ],
      "evidence": {
        "minItems": 1
      }
    },
    "C4": {
      "facts": [
        {
          "id": "c4_fig_1",
          "type": "number",
          "required": true,
          "min": 0,
          "code": "C4.1",
          "columns": [
            "ago_36m",
            "now"
          ]
        },
        {
          "id": "c4_fig_2",
          "type": "percentage",
          "required": true,
          "min": 0,
          "max": 100,
          "code": "C4.2",
          "columns": [
            "ago_36m",
            "now"
          ]
        }
      ],
      "applies": {
        "id": "c4_applies",
        "type": "multiselect",
        "required": true,
        "options": [
          {
            "value": "designed_for_women_or_girls"
          },
          {
            "value": "improve_their_health_safety_income_or_time"
          },
          {
            "value": "lower_the_cost_of_or_other_barriers_to_access_fo"
          },
          {
            "value": "used_mainly_by_women"
          },
          {
            "value": "none_of_these",
            "exclusive": true
          }
        ],
        "minSelected": 1,
        "column": "applies"
      },
      "stand": {
        "id": "c4_where_you_stand",
        "type": "single_select",
        "required": true,
        "options": [
          {
            "value": 1
          },
          {
            "value": 2
          },
          {
            "value": 3
          },
          {
            "value": 4
          }
        ],
        "column": "where_you_stand"
      },
      "star": [
        {
          "id": "c4_star_s",
          "type": "textarea",
          "required": true,
          "wordLimit": 100,
          "column": "star_situation"
        },
        {
          "id": "c4_star_t",
          "type": "textarea",
          "required": true,
          "wordLimit": 100,
          "column": "star_task"
        },
        {
          "id": "c4_star_a",
          "type": "textarea",
          "required": true,
          "wordLimit": 100,
          "column": "star_action"
        },
        {
          "id": "c4_star_r",
          "type": "textarea",
          "required": true,
          "wordLimit": 100,
          "column": "star_result"
        }
      ],
      "evidence": {
        "minItems": 1
      }
    },
    "C5": {
      "facts": [
        {
          "id": "c5_fig_1",
          "type": "number",
          "required": true,
          "min": 0,
          "code": "C5.1",
          "columns": [
            "ago_36m",
            "now"
          ]
        },
        {
          "id": "c5_fig_2",
          "type": "number",
          "required": true,
          "min": 0,
          "code": "C5.2",
          "columns": [
            "ago_36m",
            "now"
          ],
          "lte": "C5.1"
        },
        {
          "id": "c5_fig_3",
          "type": "percentage",
          "required": false,
          "min": 0,
          "max": 100,
          "code": "C5.3",
          "columns": [
            "ago_36m",
            "now"
          ]
        }
      ],
      "applies": {
        "id": "c5_applies",
        "type": "multiselect",
        "required": true,
        "options": [
          {
            "value": "faster_payment_terms_for_women_owned_suppliers"
          },
          {
            "value": "supplier_development_or_capacity_building"
          },
          {
            "value": "inclusive_tendering"
          },
          {
            "value": "collect_supplier_diversity_data"
          },
          {
            "value": "a_supplier_code_of_conduct_that_covers_gender"
          },
          {
            "value": "none_of_these",
            "exclusive": true
          }
        ],
        "minSelected": 1,
        "column": "applies"
      },
      "stand": {
        "id": "c5_where_you_stand",
        "type": "single_select",
        "required": true,
        "options": [
          {
            "value": 1
          },
          {
            "value": 2
          },
          {
            "value": 3
          },
          {
            "value": 4
          }
        ],
        "column": "where_you_stand"
      },
      "star": [
        {
          "id": "c5_star_s",
          "type": "textarea",
          "required": true,
          "wordLimit": 100,
          "column": "star_situation"
        },
        {
          "id": "c5_star_t",
          "type": "textarea",
          "required": true,
          "wordLimit": 100,
          "column": "star_task"
        },
        {
          "id": "c5_star_a",
          "type": "textarea",
          "required": true,
          "wordLimit": 100,
          "column": "star_action"
        },
        {
          "id": "c5_star_r",
          "type": "textarea",
          "required": true,
          "wordLimit": 100,
          "column": "star_result"
        }
      ],
      "evidence": {
        "minItems": 1
      }
    }
  },
  "categoriesEntered": {
    "min": 1,
    "max": 5
  }
}
$rules$::jsonb);

-- -----------------------------------------------------------------------------
-- Helpers mirroring src/lib/words.ts and src/lib/validation/rules.ts
-- -----------------------------------------------------------------------------

-- JavaScript's \s (String.prototype.trim and /\s+/), as a regex class.
create function public.form_ws() returns text
language sql immutable parallel safe set search_path = '' as $$
  select '[\t\n\v\f\r    -     　﻿]'
$$;

-- countWords: whitespace-separated words; empty or blank text is 0.
create function public.form_word_count(p_text text) returns int
language sql immutable parallel safe set search_path = '' as $$
  select case
    when p_text is null or p_text ~ ('^' || public.form_ws() || '*$') then 0
    else cardinality(regexp_split_to_array(
      regexp_replace(p_text, '^' || public.form_ws() || '+|' || public.form_ws() || '+$', '', 'g'),
      public.form_ws() || '+'))
  end
$$;

-- isEmpty: missing, null, blank text or an empty list.
create function public.form_is_empty(p_value jsonb) returns boolean
language sql immutable parallel safe set search_path = '' as $$
  select p_value is null
      or jsonb_typeof(p_value) = 'null'
      or (jsonb_typeof(p_value) = 'string' and (p_value #>> '{}') ~ ('^' || public.form_ws() || '*$'))
      or (jsonb_typeof(p_value) = 'array' and jsonb_array_length(p_value) = 0)
$$;

-- checkField: the error code for one field's value, or null. p_values holds
-- the other fields of the same step (for showWhen, requiredWhen,
-- requiredUnless). Keep in step with src/lib/validation/rules.ts.
create function public.form_check_field(p_field jsonb, p_value jsonb, p_values jsonb) returns text
language plpgsql stable parallel safe set search_path = '' as $$
declare
  v_type     text := p_field ->> 'type';
  v_required boolean;
  v_other    jsonb;
  v_only     jsonb;
  v_ticked   jsonb;
  v_text     text;
  v_number   numeric;
  v_max      numeric;
begin
  -- Hidden fields are not validated.
  if p_field ? 'showWhen'
     and (p_values -> (p_field #>> '{showWhen,field}')) is distinct from (p_field #> '{showWhen,equals}') then
    return null;
  end if;

  -- required, requiredWhen, requiredUnless
  if p_field ? 'requiredWhen' then
    v_required := coalesce((p_values -> (p_field #>> '{requiredWhen,field}')) = (p_field #> '{requiredWhen,equals}'), false);
  else
    v_required := coalesce((p_field ->> 'required')::boolean, false);
    if p_field ? 'requiredUnless' then
      v_other := p_values -> (p_field #>> '{requiredUnless,field}');
      v_only := p_field #> '{requiredUnless,equalsOnly}';
      if jsonb_typeof(v_other) = 'array'
         and jsonb_array_length(v_other) = jsonb_array_length(v_only)
         and v_other @> v_only then
        v_required := false;
      end if;
    end if;
  end if;

  if v_type = 'checkbox' then
    if p_value is not null and jsonb_typeof(p_value) not in ('null', 'boolean') then return 'invalid'; end if;
    if v_required and p_value is distinct from 'true'::jsonb then return 'must_be_true'; end if;
    return null;
  end if;

  if v_type = 'multiselect' then
    if p_value is not null and jsonb_typeof(p_value) not in ('null', 'array') then return 'invalid'; end if;
    v_ticked := case when p_value is null or jsonb_typeof(p_value) = 'null' then '[]'::jsonb else p_value end;
    if exists (
      select 1 from jsonb_array_elements(v_ticked) t (v)
      where not exists (select 1 from jsonb_array_elements(p_field -> 'options') o (opt) where o.opt -> 'value' = t.v)
    ) then
      return 'invalid_option';
    end if;
    if jsonb_array_length(v_ticked) > 1 and exists (
      select 1 from jsonb_array_elements(v_ticked) t (v)
      join jsonb_array_elements(p_field -> 'options') o (opt) on o.opt -> 'value' = t.v
      where coalesce((o.opt ->> 'exclusive')::boolean, false)
    ) then
      return 'exclusive';
    end if;
    if v_required and jsonb_array_length(v_ticked) < coalesce((p_field ->> 'minSelected')::int, 1) then
      return 'min_selected';
    end if;
    return null;
  end if;

  if public.form_is_empty(p_value) then
    return case when v_required then 'required' end;
  end if;

  if v_type in ('text', 'tel', 'textarea', 'email') then
    if jsonb_typeof(p_value) <> 'string' then return 'invalid'; end if;
    v_text := p_value #>> '{}';
    if v_type = 'email' and regexp_replace(v_text, '^' || public.form_ws() || '+|' || public.form_ws() || '+$', '', 'g')
        !~ '^(?:[A-Za-z0-9_''+\-]+\.)*[A-Za-z0-9_''+\-]*[A-Za-z0-9_+-]@(?:[A-Za-z0-9][A-Za-z0-9\-]*\.)+[A-Za-z]{2,}$' then
      return 'email'; -- Zod's z.email() pattern
    end if;
    if p_field ? 'wordLimit' and public.form_word_count(v_text) > (p_field ->> 'wordLimit')::int then
      return 'word_limit';
    end if;
    return null;
  end if;

  if v_type in ('year', 'number', 'currency_gbp', 'percentage') then
    if jsonb_typeof(p_value) <> 'number' then return 'invalid'; end if;
    v_number := (p_value #>> '{}')::numeric;
    if v_type = 'year' and v_number <> trunc(v_number) then return 'integer'; end if;
    if jsonb_typeof(p_field -> 'min') = 'number' and v_number < (p_field ->> 'min')::numeric then return 'min'; end if;
    v_max := case
      when p_field ->> 'max' = 'current_year' then extract(year from (now() at time zone 'Europe/London'))
      when jsonb_typeof(p_field -> 'max') = 'number' then (p_field ->> 'max')::numeric
    end;
    if v_max is not null and v_number > v_max then return 'max'; end if;
    return null;
  end if;

  if v_type = 'single_select' then
    if not exists (select 1 from jsonb_array_elements(p_field -> 'options') o (opt) where o.opt -> 'value' = p_value) then
      return 'invalid_option';
    end if;
    return null;
  end if;

  raise exception 'No validation rule for field type "%" (%)', v_type, p_field ->> 'id';
end;
$$;

-- Errors of one category, as [{ key, code }] (mirrors categorySchema in
-- src/lib/validation/schemas.ts). p_row: the category row as jsonb (or null
-- when no row exists); p_evidence: its number of evidence items.
create function public.form_category_errors(p_rules jsonb, p_row jsonb, p_evidence int) returns jsonb
language plpgsql stable parallel safe set search_path = '' as $$
declare
  v_errors  jsonb := '[]';
  v_figures jsonb := coalesce(p_row -> 'figures', '{}');
  v_row     jsonb;
  v_col     text;
  v_value   jsonb;
  v_total   jsonb;
  v_code    text;
  v_field   jsonb;
begin
  -- Facts and figures: each cell as its own number field, then "of whom".
  if jsonb_typeof(v_figures) <> 'object' then
    v_errors := v_errors || jsonb_build_object('key', 'figures', 'code', 'invalid');
  else
    for v_code in select k from jsonb_object_keys(v_figures) k loop
      if not exists (select 1 from jsonb_array_elements(p_rules -> 'facts') r (f) where r.f ->> 'code' = v_code) then
        v_errors := v_errors || jsonb_build_object('key', 'figures.' || v_code, 'code', 'unknown_field');
      end if;
    end loop;
    for v_row in select f from jsonb_array_elements(p_rules -> 'facts') r (f) loop
      for v_col in select c from jsonb_array_elements_text(v_row -> 'columns') x (c) loop
        v_value := v_figures #> array[v_row ->> 'code', v_col];
        v_code := public.form_check_field(v_row, v_value, '{}');
        if v_code is not null then
          v_errors := v_errors || jsonb_build_object('key', 'figures.' || (v_row ->> 'code') || '.' || v_col, 'code', v_code);
        elsif jsonb_typeof(v_value) = 'number' and v_row ? 'lte' then
          v_total := v_figures #> array[v_row ->> 'lte', v_col];
          if jsonb_typeof(v_total) = 'number' and (v_value #>> '{}')::numeric > (v_total #>> '{}')::numeric then
            v_errors := v_errors || jsonb_build_object('key', 'figures.' || (v_row ->> 'code') || '.' || v_col, 'code', 'lte');
          end if;
        end if;
      end loop;
    end loop;
  end if;

  -- What applies to you, Where you stand, Your story.
  for v_field in
    select p_rules -> 'applies'
    union all select p_rules -> 'stand'
    union all select f from jsonb_array_elements(p_rules -> 'star') s (f)
  loop
    v_code := public.form_check_field(v_field, p_row -> (v_field ->> 'column'), '{}');
    if v_code is not null then
      v_errors := v_errors || jsonb_build_object('key', v_field ->> 'column', 'code', v_code);
    end if;
  end loop;

  -- Evidence: at least one item (the maximum is the evidence trigger's job).
  if p_evidence < coalesce((p_rules #>> '{evidence,minItems}')::int, 1) then
    v_errors := v_errors || jsonb_build_object('key', 'evidence_count', 'code', 'min_items');
  end if;
  return v_errors;
end;
$$;

-- Spectrum position (PRD 11.1): the mode, ties to the lower position.
create function public.spectrum_mode(p_positions smallint[]) returns smallint
language sql immutable parallel safe set search_path = '' as $$
  select p from unnest(p_positions) p where p is not null
  group by p order by count(*) desc, p asc limit 1
$$;

revoke execute on function public.form_ws(), public.form_word_count(text), public.form_is_empty(jsonb),
  public.form_check_field(jsonb, jsonb, jsonb), public.form_category_errors(jsonb, jsonb, int),
  public.spectrum_mode(smallint[])
  from public, anon, authenticated;

-- -----------------------------------------------------------------------------
-- submit_application()
-- -----------------------------------------------------------------------------
create function public.submit_application() returns jsonb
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
  for v_cat in select k from jsonb_object_keys(v_rules -> 'categories') k order by k loop
    select to_jsonb(c) into v_row from public.application_categories c
     where c.application_id = v_app.id and c.category::text = v_cat;
    if v_row is not null and (v_row ->> 'entered')::boolean is false then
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

  -- Spectrum, from the entered categories' answers.
  select array_agg(c.where_you_stand) into v_positions from public.application_categories c
   where c.application_id = v_app.id and c.category::text = any (v_entered);
  v_overall := public.spectrum_mode(v_positions);
  select max(p) into v_highest from unnest(v_positions) p;

  update public.applications a
     set declared_at = now(),
         spectrum_overall = v_overall,
         spectrum_highest = v_highest,
         status = 'submitted'
   where a.id = v_app.id
  returning * into v_app;
  v_values := to_jsonb(v_app);

  -- Everything the confirmation page and report need (PRD 4.3, 4.4): the
  -- application is detached now and cannot be fetched again.
  return jsonb_build_object(
    'ok', true,
    'submittedAt', v_app.submitted_at,
    'declaredAt', v_app.declared_at,
    'answers', (
      select jsonb_object_agg(s.section, (
        select coalesce(jsonb_object_agg(f ->> 'id',
          case when s.section = 'E' then v_cpp -> (f ->> 'id') else v_values -> (f ->> 'id') end), '{}')
        from jsonb_array_elements(v_rules #> array['sections', s.section]) x (f)))
      from unnest(array['A', 'B', 'D', 'E', 'declarations']) s (section)
    ),
    'categories', (
      select jsonb_agg(jsonb_build_object(
        'code', k.code,
        'entered', k.code = any (v_entered),
        'figures', c.figures,
        'applies', to_jsonb(c.applies),
        'whereYouStand', c.where_you_stand,
        'star', jsonb_build_object('S', c.star_situation, 'T', c.star_task, 'A', c.star_action, 'R', c.star_result),
        'evidence', (
          select coalesce(jsonb_agg(jsonb_build_object(
            'kind', e.kind, 'fileName', e.file_name, 'sizeBytes', e.size_bytes, 'url', e.url) order by e.created_at), '[]')
          from public.evidence_items e
          where e.application_id = v_app.id and e.category::text = k.code)
      ) order by k.code)
      from jsonb_object_keys(v_rules -> 'categories') k (code)
      left join public.application_categories c on c.application_id = v_app.id and c.category::text = k.code
    ),
    'spectrum', jsonb_build_object(
      'overall', v_overall,
      'highest', v_highest,
      'positions', (
        select coalesce(jsonb_object_agg(c.category, c.where_you_stand), '{}')
        from public.application_categories c
        where c.application_id = v_app.id and c.category::text = any (v_entered)))
  );
end;
$$;

revoke execute on function public.submit_application() from public, anon;
grant execute on function public.submit_application() to authenticated;
