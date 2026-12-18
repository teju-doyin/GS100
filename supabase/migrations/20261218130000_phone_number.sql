-- =============================================================================
-- UK Gender Smart 100: phone number check (decision 51; PRD 6.1;
-- form-content.json 0.6)
--
--   * "Phone number" accepts digits and spaces, with an optional leading +,
--     and at least one digit. public.form_check_field returns 'phone'
--     otherwise, as checkField does in src/lib/validation/rules.ts.
--   * public.form_rules is updated to form-content.json 0.6 (the version
--     only: no field rule changed; the tel type carries the phone rule).
--
-- form_check_field is otherwise unchanged (20261215120000).
-- =============================================================================

update public.form_rules set rules = $rules$
{
  "version": "0.6",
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

-- -----------------------------------------------------------------------------
-- form_check_field()
-- -----------------------------------------------------------------------------
-- checkField: the error code for one field's value, or null. p_values holds
-- the other fields of the same step (for showWhen, requiredWhen,
-- requiredUnless). Keep in step with src/lib/validation/rules.ts.
create or replace function public.form_check_field(p_field jsonb, p_value jsonb, p_values jsonb) returns text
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
    -- A phone number (decision 51): digits and spaces, an optional leading +,
    -- at least one digit; on the trimmed value (PHONE in rules.ts).
    if v_type = 'tel' and regexp_replace(v_text, '^' || public.form_ws() || '+|' || public.form_ws() || '+$', '', 'g')
        !~ '^\+?[0-9 ]*[0-9][0-9 ]*$' then
      return 'phone';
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

revoke execute on function public.form_check_field(jsonb, jsonb, jsonb) from public, anon, authenticated;
