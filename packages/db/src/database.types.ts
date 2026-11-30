// PLACEHOLDER — hand-written to match supabase/migrations until the local
// database can run. Regenerate with `pnpm db:types` (needs Docker) and commit
// the generated file in place of this one.

export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string;
          role: Database["public"]["Enums"]["app_role"];
          full_name: string | null;
          phone: string | null;
          email: string | null;
          locale: Database["public"]["Enums"]["app_locale"];
          is_active: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id: string;
          role?: Database["public"]["Enums"]["app_role"];
          full_name?: string | null;
          phone?: string | null;
          email?: string | null;
          locale?: Database["public"]["Enums"]["app_locale"];
          is_active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          role?: Database["public"]["Enums"]["app_role"];
          full_name?: string | null;
          phone?: string | null;
          email?: string | null;
          locale?: Database["public"]["Enums"]["app_locale"];
          is_active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
    };
    Views: { [_ in never]: never };
    Functions: {
      auth_role: { Args: never; Returns: Database["public"]["Enums"]["app_role"] };
      set_user_role: {
        Args: { p_user_id: string; p_role: Database["public"]["Enums"]["app_role"] };
        Returns: undefined;
      };
    };
    Enums: {
      app_role: "customer" | "staff" | "admin";
      app_locale: "en" | "ar";
    };
    CompositeTypes: { [_ in never]: never };
  };
};
