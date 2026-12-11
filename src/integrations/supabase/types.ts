export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.15"
  }
  public: {
    Tables: {
      comment_reactions: {
        Row: {
          comment_id: string
          created_at: string
          id: string
          updated_at: string
          visitor_id: string
          vote: number
        }
        ComputedFields: never
        Insert: {
          comment_id: string
          created_at?: string
          id?: string
          updated_at?: string
          visitor_id: string
          vote: number
        }
        Update: {
          comment_id?: string
          created_at?: string
          id?: string
          updated_at?: string
          visitor_id?: string
          vote?: number
        }
        Relationships: [
          {
            foreignKeyName: "comment_reactions_comment_id_fkey"
            columns: ["comment_id"]
            isOneToOne: false
            referencedRelation: "comments"
            referencedColumns: ["id"]
          },
        ]
      }
      comment_replies: {
        Row: {
          author_name: string | null
          body: string
          comment_id: string
          created_at: string
          id: string
          is_team_reply: boolean
          project_id: string
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          author_name?: string | null
          body: string
          comment_id: string
          created_at?: string
          id?: string
          is_team_reply?: boolean
          project_id: string
          status?: string
          updated_at?: string
        }
        Update: {
          author_name?: string | null
          body?: string
          comment_id?: string
          created_at?: string
          id?: string
          is_team_reply?: boolean
          project_id?: string
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "comment_replies_comment_id_fkey"
            columns: ["comment_id"]
            isOneToOne: false
            referencedRelation: "comments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "comment_replies_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
        ]
      }
      comments: {
        Row: {
          attributes: NonNullable<Json>
          author_email: string | null
          author_name: string | null
          body: string
          category: string | null
          created_at: string
          geometry: NonNullable<Json>
          geometry_type: string
          id: string
          lat: number
          lng: number
          photo_path: string | null
          project_id: string
          source: string
          status: Database["public"]["Enums"]["comment_status"]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          attributes?: NonNullable<Json>
          author_email?: string | null
          author_name?: string | null
          body: string
          category?: string | null
          created_at?: string
          geometry?: NonNullable<Json>
          geometry_type?: string
          id?: string
          lat: number
          lng: number
          photo_path?: string | null
          project_id: string
          source?: string
          status?: Database["public"]["Enums"]["comment_status"]
          updated_at?: string
        }
        Update: {
          attributes?: NonNullable<Json>
          author_email?: string | null
          author_name?: string | null
          body?: string
          category?: string | null
          created_at?: string
          geometry?: NonNullable<Json>
          geometry_type?: string
          id?: string
          lat?: number
          lng?: number
          photo_path?: string | null
          project_id?: string
          source?: string
          status?: Database["public"]["Enums"]["comment_status"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "comments_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
        ]
      }
      layer_folders: {
        Row: {
          collapsed: boolean
          created_at: string
          id: string
          name: string
          parent_id: string | null
          project_id: string
          sort_order: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          collapsed?: boolean
          created_at?: string
          id?: string
          name?: string
          parent_id?: string | null
          project_id: string
          sort_order?: number
          updated_at?: string
        }
        Update: {
          collapsed?: boolean
          created_at?: string
          id?: string
          name?: string
          parent_id?: string | null
          project_id?: string
          sort_order?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "layer_folders_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "layer_folders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "layer_folders_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
        ]
      }
      layer_styles: {
        Row: {
          circle_radius: number
          created_at: string
          fill_color: string
          fill_opacity: number
          id: string
          label_config: NonNullable<Json>
          layer_id: string
          popup_config: NonNullable<Json>
          stroke_color: string
          stroke_width: number
          style_config: NonNullable<Json>
          style_mode: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          circle_radius?: number
          created_at?: string
          fill_color?: string
          fill_opacity?: number
          id?: string
          label_config?: NonNullable<Json>
          layer_id: string
          popup_config?: NonNullable<Json>
          stroke_color?: string
          stroke_width?: number
          style_config?: NonNullable<Json>
          style_mode?: string
          updated_at?: string
        }
        Update: {
          circle_radius?: number
          created_at?: string
          fill_color?: string
          fill_opacity?: number
          id?: string
          label_config?: NonNullable<Json>
          layer_id?: string
          popup_config?: NonNullable<Json>
          stroke_color?: string
          stroke_width?: number
          style_config?: NonNullable<Json>
          style_mode?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "layer_styles_layer_id_fkey"
            columns: ["layer_id"]
            isOneToOne: true
            referencedRelation: "layers"
            referencedColumns: ["id"]
          },
        ]
      }
      layers: {
        Row: {
          bbox: number[] | null
          created_at: string
          feature_count: number
          fields: NonNullable<Json>
          filter_config: NonNullable<Json>
          folder_id: string | null
          geometry_type: Database["public"]["Enums"]["layer_geometry_type"]
          id: string
          last_refreshed_at: string | null
          name: string
          opacity: number
          project_id: string
          raster_style: NonNullable<Json>
          sort_order: number
          source_type: Database["public"]["Enums"]["layer_source_type"]
          source_url: string | null
          storage_path: string | null
          updated_at: string
          visible: boolean
        }
        ComputedFields: never
        Insert: {
          bbox?: number[] | null
          created_at?: string
          feature_count?: number
          fields?: NonNullable<Json>
          filter_config?: NonNullable<Json>
          folder_id?: string | null
          geometry_type?: Database["public"]["Enums"]["layer_geometry_type"]
          id?: string
          last_refreshed_at?: string | null
          name: string
          opacity?: number
          project_id: string
          raster_style?: NonNullable<Json>
          sort_order?: number
          source_type: Database["public"]["Enums"]["layer_source_type"]
          source_url?: string | null
          storage_path?: string | null
          updated_at?: string
          visible?: boolean
        }
        Update: {
          bbox?: number[] | null
          created_at?: string
          feature_count?: number
          fields?: NonNullable<Json>
          filter_config?: NonNullable<Json>
          folder_id?: string | null
          geometry_type?: Database["public"]["Enums"]["layer_geometry_type"]
          id?: string
          last_refreshed_at?: string | null
          name?: string
          opacity?: number
          project_id?: string
          raster_style?: NonNullable<Json>
          sort_order?: number
          source_type?: Database["public"]["Enums"]["layer_source_type"]
          source_url?: string | null
          storage_path?: string | null
          updated_at?: string
          visible?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "layers_folder_id_fkey"
            columns: ["folder_id"]
            isOneToOne: false
            referencedRelation: "layer_folders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "layers_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          avatar_url: string | null
          created_at: string
          display_name: string | null
          id: string
          updated_at: string
          username: string | null
        }
        ComputedFields: never
        Insert: {
          avatar_url?: string | null
          created_at?: string
          display_name?: string | null
          id: string
          updated_at?: string
          username?: string | null
        }
        Update: {
          avatar_url?: string | null
          created_at?: string
          display_name?: string | null
          id?: string
          updated_at?: string
          username?: string | null
        }
        Relationships: []
      }
      project_folders: {
        Row: {
          collapsed: boolean
          created_at: string
          id: string
          name: string
          owner_id: string
          parent_id: string | null
          sort_order: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          collapsed?: boolean
          created_at?: string
          id?: string
          name?: string
          owner_id: string
          parent_id?: string | null
          sort_order?: number
          updated_at?: string
        }
        Update: {
          collapsed?: boolean
          created_at?: string
          id?: string
          name?: string
          owner_id?: string
          parent_id?: string | null
          sort_order?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "project_folders_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "project_folders"
            referencedColumns: ["id"]
          },
        ]
      }
      project_invites: {
        Row: {
          accepted_at: string | null
          created_at: string
          email: string
          expires_at: string
          id: string
          invited_by: string | null
          project_id: string
          role: Database["public"]["Enums"]["project_role"]
          token: string
        }
        ComputedFields: never
        Insert: {
          accepted_at?: string | null
          created_at?: string
          email: string
          expires_at?: string
          id?: string
          invited_by?: string | null
          project_id: string
          role?: Database["public"]["Enums"]["project_role"]
          token?: string
        }
        Update: {
          accepted_at?: string | null
          created_at?: string
          email?: string
          expires_at?: string
          id?: string
          invited_by?: string | null
          project_id?: string
          role?: Database["public"]["Enums"]["project_role"]
          token?: string
        }
        Relationships: [
          {
            foreignKeyName: "project_invites_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
        ]
      }
      project_members: {
        Row: {
          created_at: string
          id: string
          invited_by: string | null
          project_id: string
          role: Database["public"]["Enums"]["project_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          invited_by?: string | null
          project_id: string
          role?: Database["public"]["Enums"]["project_role"]
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          invited_by?: string | null
          project_id?: string
          role?: Database["public"]["Enums"]["project_role"]
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "project_members_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
        ]
      }
      project_slug_redirects: {
        Row: {
          created_at: string
          id: string
          old_owner_id: string
          old_slug: string
          project_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          old_owner_id: string
          old_slug: string
          project_id: string
        }
        Update: {
          created_at?: string
          id?: string
          old_owner_id?: string
          old_slug?: string
          project_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "project_slug_redirects_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
        ]
      }
      project_views: {
        Row: {
          basemap: string
          created_at: string
          description: string | null
          embed_config: NonNullable<Json>
          id: string
          is_main: boolean
          map_bearing: number
          map_center: number[]
          map_pitch: number
          map_zoom: number
          name: string
          project_id: string
          published_at: string | null
          scale_units: string
          show_legend: boolean
          show_view_nav: boolean
          slug: string
          sort_order: number
          status: Database["public"]["Enums"]["project_status"]
          thumbnail_url: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          basemap?: string
          created_at?: string
          description?: string | null
          embed_config?: NonNullable<Json>
          id?: string
          is_main?: boolean
          map_bearing?: number
          map_center?: number[]
          map_pitch?: number
          map_zoom?: number
          name: string
          project_id: string
          published_at?: string | null
          scale_units?: string
          show_legend?: boolean
          show_view_nav?: boolean
          slug?: string
          sort_order?: number
          status?: Database["public"]["Enums"]["project_status"]
          thumbnail_url?: string | null
          updated_at?: string
        }
        Update: {
          basemap?: string
          created_at?: string
          description?: string | null
          embed_config?: NonNullable<Json>
          id?: string
          is_main?: boolean
          map_bearing?: number
          map_center?: number[]
          map_pitch?: number
          map_zoom?: number
          name?: string
          project_id?: string
          published_at?: string | null
          scale_units?: string
          show_legend?: boolean
          show_view_nav?: boolean
          slug?: string
          sort_order?: number
          status?: Database["public"]["Enums"]["project_status"]
          thumbnail_url?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "project_views_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
        ]
      }
      projects: {
        Row: {
          author: string | null
          basemap: string
          comment_categories: string[]
          comments_allow_shapes: boolean
          comments_enabled: boolean
          comments_require_approval: boolean
          created_at: string
          credits: string | null
          data_sources: string | null
          default_view_id: string | null
          description: string | null
          embed_config: NonNullable<Json>
          folder_id: string | null
          icon_mode: string
          icon_path: string | null
          id: string
          map_bearing: number
          map_center: number[]
          map_pitch: number
          map_zoom: number
          owner_id: string
          published_at: string | null
          published_slug: string | null
          scale_units: string
          show_legend: boolean
          slug: string
          sort_order: number
          status: Database["public"]["Enums"]["project_status"]
          tags: string[]
          thumbnail_url: string | null
          title: string
          updated_at: string
          view_nav_enabled: boolean
        }
        ComputedFields: never
        Insert: {
          author?: string | null
          basemap?: string
          comment_categories?: string[]
          comments_allow_shapes?: boolean
          comments_enabled?: boolean
          comments_require_approval?: boolean
          created_at?: string
          credits?: string | null
          data_sources?: string | null
          default_view_id?: string | null
          description?: string | null
          embed_config?: NonNullable<Json>
          folder_id?: string | null
          icon_mode?: string
          icon_path?: string | null
          id?: string
          map_bearing?: number
          map_center?: number[]
          map_pitch?: number
          map_zoom?: number
          owner_id: string
          published_at?: string | null
          published_slug?: string | null
          scale_units?: string
          show_legend?: boolean
          slug: string
          sort_order?: number
          status?: Database["public"]["Enums"]["project_status"]
          tags?: string[]
          thumbnail_url?: string | null
          title: string
          updated_at?: string
          view_nav_enabled?: boolean
        }
        Update: {
          author?: string | null
          basemap?: string
          comment_categories?: string[]
          comments_allow_shapes?: boolean
          comments_enabled?: boolean
          comments_require_approval?: boolean
          created_at?: string
          credits?: string | null
          data_sources?: string | null
          default_view_id?: string | null
          description?: string | null
          embed_config?: NonNullable<Json>
          folder_id?: string | null
          icon_mode?: string
          icon_path?: string | null
          id?: string
          map_bearing?: number
          map_center?: number[]
          map_pitch?: number
          map_zoom?: number
          owner_id?: string
          published_at?: string | null
          published_slug?: string | null
          scale_units?: string
          show_legend?: boolean
          slug?: string
          sort_order?: number
          status?: Database["public"]["Enums"]["project_status"]
          tags?: string[]
          thumbnail_url?: string | null
          title?: string
          updated_at?: string
          view_nav_enabled?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "projects_default_view_id_fkey"
            columns: ["default_view_id"]
            isOneToOne: false
            referencedRelation: "project_views"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "projects_folder_id_fkey"
            columns: ["folder_id"]
            isOneToOne: false
            referencedRelation: "project_folders"
            referencedColumns: ["id"]
          },
        ]
      }
      view_layers: {
        Row: {
          filter_config: NonNullable<Json>
          id: string
          layer_id: string
          opacity: number
          raster_style: Json | null
          sort_order: number
          style_override: Json | null
          view_id: string
          visible: boolean
        }
        ComputedFields: never
        Insert: {
          filter_config?: NonNullable<Json>
          id?: string
          layer_id: string
          opacity?: number
          raster_style?: Json | null
          sort_order?: number
          style_override?: Json | null
          view_id: string
          visible?: boolean
        }
        Update: {
          filter_config?: NonNullable<Json>
          id?: string
          layer_id?: string
          opacity?: number
          raster_style?: Json | null
          sort_order?: number
          style_override?: Json | null
          view_id?: string
          visible?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "view_layers_layer_id_fkey"
            columns: ["layer_id"]
            isOneToOne: false
            referencedRelation: "layers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "view_layers_view_id_fkey"
            columns: ["view_id"]
            isOneToOne: false
            referencedRelation: "project_views"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      add_project_member: {
        Args: {
          _project_id: string
          _role: Database["public"]["Enums"]["project_role"]
          _username: string
        }
        Returns: undefined
      }
      cancel_project_invite: {
        Args: { _invite_id: string }
        Returns: undefined
      }
      claim_my_invites: { Args: Record<PropertyKey, never>; Returns: number }
      create_project_invite: {
        Args: {
          _email: string
          _project_id: string
          _role: Database["public"]["Enums"]["project_role"]
        }
        Returns: string
      }
      get_invite_info: {
        Args: { _token: string }
        Returns: {
          accepted: boolean
          email: string
          expired: boolean
          inviter: string
          project_title: string
          role: string
        }[]
      }
      is_username_available: {
        Args: { _self?: string; _username: string }
        Returns: boolean
      }
      list_project_members: {
        Args: { _project_id: string }
        Returns: {
          avatar_url: string
          display_name: string
          member_id: string
          role: string
          user_id: string
          username: string
        }[]
      }
      list_shared_projects: {
        Args: Record<PropertyKey, never>
        Returns: {
          description: string
          id: string
          owner_display_name: string
          owner_username: string
          role: string
          slug: string
          status: Database["public"]["Enums"]["project_status"]
          thumbnail_url: string
          title: string
          updated_at: string
        }[]
      }
      project_role_rank: { Args: { _project_id: string }; Returns: number }
      remove_project_member: {
        Args: { _member_id: string }
        Returns: undefined
      }
      renew_project_invite: { Args: { _invite_id: string }; Returns: string }
      transfer_project_ownership: {
        Args: { _member_id: string; _project_id: string }
        Returns: string
      }
      update_project_member: {
        Args: {
          _member_id: string
          _role: Database["public"]["Enums"]["project_role"]
        }
        Returns: undefined
      }
      user_project_ids: { Args: { _min_rank: number }; Returns: string[] }
    }
    Enums: {
      comment_status: "pending" | "approved" | "hidden" | "rejected"
      layer_geometry_type: "point" | "line" | "polygon" | "mixed" | "raster"
      layer_source_type:
        | "geojson_file"
        | "csv_url"
        | "arcgis_rest"
        | "raster_arcgis"
      project_role: "admin" | "editor" | "moderator" | "viewer"
      project_status: "draft" | "published" | "archived"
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
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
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
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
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
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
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
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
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
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      comment_status: ["pending", "approved", "hidden", "rejected"],
      layer_geometry_type: ["point", "line", "polygon", "mixed", "raster"],
      layer_source_type: [
        "geojson_file",
        "csv_url",
        "arcgis_rest",
        "raster_arcgis",
      ],
      project_role: ["admin", "editor", "moderator", "viewer"],
      project_status: ["draft", "published", "archived"],
    },
  },
} as const
