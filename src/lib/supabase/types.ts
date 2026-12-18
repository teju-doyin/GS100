export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  graphql_public: {
    Tables: {
      [_ in never]: never
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      graphql: {
        Args: {
          extensions?: Json
          operationName?: string
          query?: string
          variables?: Json
        }
        Returns: Json
      }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
  public: {
    Tables: {
      application_categories: {
        Row: {
          application_id: string
          applies: string[]
          category: Database["public"]["Enums"]["category_code"]
          created_at: string
          entered: boolean
          figures: Json
          star_action: string | null
          star_result: string | null
          star_situation: string | null
          star_task: string | null
          updated_at: string
          where_you_stand: number | null
        }
        Insert: {
          application_id: string
          applies?: string[]
          category: Database["public"]["Enums"]["category_code"]
          created_at?: string
          entered?: boolean
          figures?: Json
          star_action?: string | null
          star_result?: string | null
          star_situation?: string | null
          star_task?: string | null
          updated_at?: string
          where_you_stand?: number | null
        }
        Update: {
          application_id?: string
          applies?: string[]
          category?: Database["public"]["Enums"]["category_code"]
          created_at?: string
          entered?: boolean
          figures?: Json
          star_action?: string | null
          star_result?: string | null
          star_situation?: string | null
          star_task?: string | null
          updated_at?: string
          where_you_stand?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "application_categories_application_id_fkey"
            columns: ["application_id"]
            isOneToOne: false
            referencedRelation: "applications"
            referencedColumns: ["id"]
          },
        ]
      }
      application_cpp: {
        Row: {
          application_id: string
          created_at: string
          e1_join_cpp: string | null
          e2_seek_capital: string | null
          e3_amount: string | null
          updated_at: string
        }
        Insert: {
          application_id: string
          created_at?: string
          e1_join_cpp?: string | null
          e2_seek_capital?: string | null
          e3_amount?: string | null
          updated_at?: string
        }
        Update: {
          application_id?: string
          created_at?: string
          e1_join_cpp?: string | null
          e2_seek_capital?: string | null
          e3_amount?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "application_cpp_application_id_fkey"
            columns: ["application_id"]
            isOneToOne: true
            referencedRelation: "applications"
            referencedColumns: ["id"]
          },
        ]
      }
      applications: {
        Row: {
          a_business_name: string | null
          a_company_number: string | null
          a_contact_email: string | null
          a_contact_name: string | null
          a_contact_phone: string | null
          a_contact_role: string | null
          a_description: string | null
          a_eligible: boolean
          a_employees_fte: number | null
          a_nominated_by: string | null
          a_sector: string | null
          a_turnover_last12: number | null
          a_turnover_prev12: number | null
          a_website: string | null
          a_year_founded: number | null
          attention_steps: number[]
          b1_risks: string[]
          b2_mitigation: string | null
          b3_change: string | null
          b3_complaint: string | null
          created_at: string
          d_anything_else: string | null
          decl_1: boolean
          decl_2: boolean
          decl_3: boolean
          decl_4: boolean
          decl_5: boolean
          decl_case_study: boolean
          decl_updates: boolean
          declared_at: string | null
          id: string
          last_step: number
          owner_id: string | null
          spectrum_highest: number | null
          spectrum_overall: number | null
          status: Database["public"]["Enums"]["application_status"]
          submitted_at: string | null
          updated_at: string
          visited_steps: number[]
        }
        Insert: {
          a_business_name?: string | null
          a_company_number?: string | null
          a_contact_email?: string | null
          a_contact_name?: string | null
          a_contact_phone?: string | null
          a_contact_role?: string | null
          a_description?: string | null
          a_eligible?: boolean
          a_employees_fte?: number | null
          a_nominated_by?: string | null
          a_sector?: string | null
          a_turnover_last12?: number | null
          a_turnover_prev12?: number | null
          a_website?: string | null
          a_year_founded?: number | null
          attention_steps?: number[]
          b1_risks?: string[]
          b2_mitigation?: string | null
          b3_change?: string | null
          b3_complaint?: string | null
          created_at?: string
          d_anything_else?: string | null
          decl_1?: boolean
          decl_2?: boolean
          decl_3?: boolean
          decl_4?: boolean
          decl_5?: boolean
          decl_case_study?: boolean
          decl_updates?: boolean
          declared_at?: string | null
          id?: string
          last_step?: number
          owner_id?: string | null
          spectrum_highest?: number | null
          spectrum_overall?: number | null
          status?: Database["public"]["Enums"]["application_status"]
          submitted_at?: string | null
          updated_at?: string
          visited_steps?: number[]
        }
        Update: {
          a_business_name?: string | null
          a_company_number?: string | null
          a_contact_email?: string | null
          a_contact_name?: string | null
          a_contact_phone?: string | null
          a_contact_role?: string | null
          a_description?: string | null
          a_eligible?: boolean
          a_employees_fte?: number | null
          a_nominated_by?: string | null
          a_sector?: string | null
          a_turnover_last12?: number | null
          a_turnover_prev12?: number | null
          a_website?: string | null
          a_year_founded?: number | null
          attention_steps?: number[]
          b1_risks?: string[]
          b2_mitigation?: string | null
          b3_change?: string | null
          b3_complaint?: string | null
          created_at?: string
          d_anything_else?: string | null
          decl_1?: boolean
          decl_2?: boolean
          decl_3?: boolean
          decl_4?: boolean
          decl_5?: boolean
          decl_case_study?: boolean
          decl_updates?: boolean
          declared_at?: string | null
          id?: string
          last_step?: number
          owner_id?: string | null
          spectrum_highest?: number | null
          spectrum_overall?: number | null
          status?: Database["public"]["Enums"]["application_status"]
          submitted_at?: string | null
          updated_at?: string
          visited_steps?: number[]
        }
        Relationships: []
      }
      evidence_items: {
        Row: {
          application_id: string
          category: Database["public"]["Enums"]["category_code"]
          created_at: string
          file_name: string | null
          id: string
          kind: Database["public"]["Enums"]["evidence_kind"]
          mime_type: string | null
          size_bytes: number
          storage_path: string | null
          url: string | null
        }
        Insert: {
          application_id: string
          category: Database["public"]["Enums"]["category_code"]
          created_at?: string
          file_name?: string | null
          id?: string
          kind: Database["public"]["Enums"]["evidence_kind"]
          mime_type?: string | null
          size_bytes?: number
          storage_path?: string | null
          url?: string | null
        }
        Update: {
          application_id?: string
          category?: Database["public"]["Enums"]["category_code"]
          created_at?: string
          file_name?: string | null
          id?: string
          kind?: Database["public"]["Enums"]["evidence_kind"]
          mime_type?: string | null
          size_bytes?: number
          storage_path?: string | null
          url?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "evidence_items_application_id_fkey"
            columns: ["application_id"]
            isOneToOne: false
            referencedRelation: "applications"
            referencedColumns: ["id"]
          },
        ]
      }
      form_rules: {
        Row: {
          id: boolean
          rules: Json
          updated_at: string
        }
        Insert: {
          id?: boolean
          rules: Json
          updated_at?: string
        }
        Update: {
          id?: boolean
          rules?: Json
          updated_at?: string
        }
        Relationships: []
      }
      programme_settings: {
        Row: {
          draft_retention_hours: number
          evidence_allowed_mime_types: string[]
          evidence_max_items: number
          evidence_max_total_bytes: number
          id: boolean
          save_later_enabled: boolean
        }
        Insert: {
          draft_retention_hours?: number
          evidence_allowed_mime_types?: string[]
          evidence_max_items?: number
          evidence_max_total_bytes?: number
          id?: boolean
          save_later_enabled?: boolean
        }
        Update: {
          draft_retention_hours?: number
          evidence_allowed_mime_types?: string[]
          evidence_max_items?: number
          evidence_max_total_bytes?: number
          id?: boolean
          save_later_enabled?: boolean
        }
        Relationships: []
      }
      storage_purge_queue: {
        Row: {
          queued_at: string
          storage_path: string
        }
        Insert: {
          queued_at?: string
          storage_path: string
        }
        Update: {
          queued_at?: string
          storage_path?: string
        }
        Relationships: []
      }
    }
    Views: {
      evidence_usage: {
        Row: {
          application_id: string | null
          category: Database["public"]["Enums"]["category_code"] | null
          item_count: number | null
          total_bytes: number | null
        }
        Relationships: [
          {
            foreignKeyName: "evidence_items_application_id_fkey"
            columns: ["application_id"]
            isOneToOne: false
            referencedRelation: "applications"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Functions: {
      category_figures_shape_ok: {
        Args: {
          p_category: Database["public"]["Enums"]["category_code"]
          p_figures: Json
        }
        Returns: boolean
      }
      form_category_errors: {
        Args: { p_evidence: number; p_row: Json; p_rules: Json }
        Returns: Json
      }
      form_check_field: {
        Args: { p_field: Json; p_value: Json; p_values: Json }
        Returns: string
      }
      form_is_empty: { Args: { p_value: Json }; Returns: boolean }
      form_word_count: { Args: { p_text: string }; Returns: number }
      form_ws: { Args: never; Returns: string }
      run_draft_cleanup: {
        Args: never
        Returns: {
          drafts_deleted: number
          files_queued: number
          users_deleted: number
        }[]
      }
      spectrum_mode: { Args: { p_positions: number[] }; Returns: number }
      start_application: { Args: never; Returns: string }
      submit_application: { Args: never; Returns: Json }
    }
    Enums: {
      application_status: "draft" | "submitted"
      category_code: "C1" | "C2" | "C3" | "C4" | "C5"
      evidence_kind: "file" | "link"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  graphql_public: {
    Enums: {},
  },
  public: {
    Enums: {
      application_status: ["draft", "submitted"],
      category_code: ["C1", "C2", "C3", "C4", "C5"],
      evidence_kind: ["file", "link"],
    },
  },
} as const

