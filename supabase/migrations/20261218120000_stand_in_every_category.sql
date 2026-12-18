-- =============================================================================
-- UK Gender Smart 100: "Where you stand" in every category (decisions 40 to 42;
-- PRD 5.2, 5.8, 11.1; form-content.json 0.4, report-content.json 0.3)
--
--   * "Where you stand" is required in all five categories, entered or not.
--     A category not entered is checked on that answer only: its other
--     sub-steps are not validated or scored.
--   * The spectrum counts all five categories: overall = the mode of
--     where_you_stand across all five, ties to the lower position; highest =
--     the highest of the five. positions returns all five.
--   * public.form_rules is updated to form-content.json 0.4 (the version
--     only: no field rule changed).
--
-- submit_application() is otherwise unchanged (20261215120000).
-- =============================================================================

update public.form_rules set rules = $rules$
{
  "version": "0.4",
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
$rules$::jsonb, updated_at = now() where id;

comment on column public.applications.spectrum_overall is
  'Gender spectrum position 1-4: mode of where_you_stand over all five categories, entered or not, ties to the lower (PRD 11.1). Set on submit.';
comment on column public.applications.spectrum_highest is
  'Highest where_you_stand over all five categories, entered or not (PRD 11.1). Set on submit.';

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
        where c.application_id = v_app.id))
  );
end;
$$;

revoke execute on function public.submit_application() from public, anon;
grant execute on function public.submit_application() to authenticated;
