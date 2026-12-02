
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "public": {
          Tables: {
            "booking_events": {
                  Row: {
                    "actor_id": string | null,"booking_id": string,"created_at": string,"from_status": Database["public"]['Enums']["booking_status"] | null,"id": number,"note": string | null,"to_status": Database["public"]['Enums']["booking_status"]
                  }
                  ComputedFields: never
                  Insert: {
                    "actor_id"?: string | null,"booking_id": string,"created_at"?: string,"from_status"?: Database["public"]['Enums']["booking_status"] | null,"id"?: never,"note"?: string | null,"to_status": Database["public"]['Enums']["booking_status"]
                  }
                  Update: {
                    "actor_id"?: string | null,"booking_id"?: string,"created_at"?: string,"from_status"?: Database["public"]['Enums']["booking_status"] | null,"id"?: never,"note"?: string | null,"to_status"?: Database["public"]['Enums']["booking_status"]
                  }
                  Relationships: [
                    {
      foreignKeyName: "booking_events_actor_id_fkey"
      columns: ["actor_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "booking_events_booking_id_fkey"
      columns: ["booking_id"]
isOneToOne: false
      referencedRelation: "bookings"
      referencedColumns: ["id"]
    }
                  ]
                },"bookings": {
                  Row: {
                    "amount_paid_sen": number,"approved_at": string | null,"approved_by": string | null,"block_range": unknown,"branch_id": string,"cancel_note": string | null,"cancel_reason": Database["public"]['Enums']["cancel_reason"] | null,"cancelled_at": string | null,"cancelled_by": string | null,"car_id": string,"closed_at": string | null,"created_at": string,"customer_id": string,"daily_rate_sen": number,"damage_fee_sen": number,"days": number,"flag_reasons": (string)[],"handed_over_at": string | null,"handed_over_by": string | null,"id": string,"late_fee_per_hour_sen": number,"late_fee_sen": number,"payment_method": Database["public"]['Enums']["payment_method"],"payment_status": Database["public"]['Enums']["payment_status"],"pickup_at": string,"ref": string,"rental_sen": number,"return_at": string,"returned_at": string | null,"returned_by": string | null,"security_deposit_sen": number,"status": Database["public"]['Enums']["booking_status"],"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "amount_paid_sen"?: number,"approved_at"?: string | null,"approved_by"?: string | null,"block_range": unknown,"branch_id": string,"cancel_note"?: string | null,"cancel_reason"?: Database["public"]['Enums']["cancel_reason"] | null,"cancelled_at"?: string | null,"cancelled_by"?: string | null,"car_id": string,"closed_at"?: string | null,"created_at"?: string,"customer_id": string,"daily_rate_sen": number,"damage_fee_sen"?: number,"days": number,"flag_reasons"?: (string)[],"handed_over_at"?: string | null,"handed_over_by"?: string | null,"id"?: string,"late_fee_per_hour_sen": number,"late_fee_sen"?: number,"payment_method"?: Database["public"]['Enums']["payment_method"],"payment_status"?: Database["public"]['Enums']["payment_status"],"pickup_at": string,"ref"?: string,"rental_sen": number,"return_at": string,"returned_at"?: string | null,"returned_by"?: string | null,"security_deposit_sen": number,"status": Database["public"]['Enums']["booking_status"],"updated_at"?: string
                  }
                  Update: {
                    "amount_paid_sen"?: number,"approved_at"?: string | null,"approved_by"?: string | null,"block_range"?: unknown,"branch_id"?: string,"cancel_note"?: string | null,"cancel_reason"?: Database["public"]['Enums']["cancel_reason"] | null,"cancelled_at"?: string | null,"cancelled_by"?: string | null,"car_id"?: string,"closed_at"?: string | null,"created_at"?: string,"customer_id"?: string,"daily_rate_sen"?: number,"damage_fee_sen"?: number,"days"?: number,"flag_reasons"?: (string)[],"handed_over_at"?: string | null,"handed_over_by"?: string | null,"id"?: string,"late_fee_per_hour_sen"?: number,"late_fee_sen"?: number,"payment_method"?: Database["public"]['Enums']["payment_method"],"payment_status"?: Database["public"]['Enums']["payment_status"],"pickup_at"?: string,"ref"?: string,"rental_sen"?: number,"return_at"?: string,"returned_at"?: string | null,"returned_by"?: string | null,"security_deposit_sen"?: number,"status"?: Database["public"]['Enums']["booking_status"],"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "bookings_approved_by_fkey"
      columns: ["approved_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "bookings_branch_id_fkey"
      columns: ["branch_id"]
isOneToOne: false
      referencedRelation: "branches"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "bookings_cancelled_by_fkey"
      columns: ["cancelled_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "bookings_car_id_fkey"
      columns: ["car_id"]
isOneToOne: false
      referencedRelation: "car_catalogue"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "bookings_car_id_fkey"
      columns: ["car_id"]
isOneToOne: false
      referencedRelation: "cars"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "bookings_customer_id_fkey"
      columns: ["customer_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "bookings_handed_over_by_fkey"
      columns: ["handed_over_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "bookings_returned_by_fkey"
      columns: ["returned_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"branches": {
                  Row: {
                    "address": string | null,"created_at": string,"id": string,"name": string
                  }
                  ComputedFields: never
                  Insert: {
                    "address"?: string | null,"created_at"?: string,"id"?: string,"name": string
                  }
                  Update: {
                    "address"?: string | null,"created_at"?: string,"id"?: string,"name"?: string
                  }
                  Relationships: [
                    
                  ]
                },"car_photos": {
                  Row: {
                    "car_id": string,"created_at": string,"id": string,"path": string,"sort": number
                  }
                  ComputedFields: never
                  Insert: {
                    "car_id": string,"created_at"?: string,"id"?: string,"path": string,"sort"?: number
                  }
                  Update: {
                    "car_id"?: string,"created_at"?: string,"id"?: string,"path"?: string,"sort"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "car_photos_car_id_fkey"
      columns: ["car_id"]
isOneToOne: false
      referencedRelation: "car_catalogue"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "car_photos_car_id_fkey"
      columns: ["car_id"]
isOneToOne: false
      referencedRelation: "cars"
      referencedColumns: ["id"]
    }
                  ]
                },"cars": {
                  Row: {
                    "branch_id": string,"colour": string | null,"cover_photo_path": string | null,"created_at": string,"created_by": string | null,"daily_rate_sen": number,"fuel_type": string,"id": string,"is_active": boolean,"late_fee_per_hour_sen": number,"make": string,"model": string,"odometer_km": number | null,"plate": string,"seats": number,"security_deposit_sen": number,"status": Database["public"]['Enums']["car_status"],"transmission": Database["public"]['Enums']["transmission"],"updated_at": string,"year": number
                  }
                  ComputedFields: never
                  Insert: {
                    "branch_id"?: string,"colour"?: string | null,"cover_photo_path"?: string | null,"created_at"?: string,"created_by"?: string | null,"daily_rate_sen": number,"fuel_type"?: string,"id"?: string,"is_active"?: boolean,"late_fee_per_hour_sen": number,"make": string,"model": string,"odometer_km"?: number | null,"plate": string,"seats": number,"security_deposit_sen": number,"status"?: Database["public"]['Enums']["car_status"],"transmission": Database["public"]['Enums']["transmission"],"updated_at"?: string,"year": number
                  }
                  Update: {
                    "branch_id"?: string,"colour"?: string | null,"cover_photo_path"?: string | null,"created_at"?: string,"created_by"?: string | null,"daily_rate_sen"?: number,"fuel_type"?: string,"id"?: string,"is_active"?: boolean,"late_fee_per_hour_sen"?: number,"make"?: string,"model"?: string,"odometer_km"?: number | null,"plate"?: string,"seats"?: number,"security_deposit_sen"?: number,"status"?: Database["public"]['Enums']["car_status"],"transmission"?: Database["public"]['Enums']["transmission"],"updated_at"?: string,"year"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "cars_branch_id_fkey"
      columns: ["branch_id"]
isOneToOne: false
      referencedRelation: "branches"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "cars_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"cash_movements": {
                  Row: {
                    "amount_sen": number,"at": string,"booking_id": string | null,"direction": Database["public"]['Enums']["cash_direction"],"id": number,"method": Database["public"]['Enums']["money_method"],"note": string | null,"reason": Database["public"]['Enums']["cash_reason"],"staff_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "amount_sen": number,"at"?: string,"booking_id"?: string | null,"direction": Database["public"]['Enums']["cash_direction"],"id"?: never,"method"?: Database["public"]['Enums']["money_method"],"note"?: string | null,"reason": Database["public"]['Enums']["cash_reason"],"staff_id"?: string | null
                  }
                  Update: {
                    "amount_sen"?: number,"at"?: string,"booking_id"?: string | null,"direction"?: Database["public"]['Enums']["cash_direction"],"id"?: never,"method"?: Database["public"]['Enums']["money_method"],"note"?: string | null,"reason"?: Database["public"]['Enums']["cash_reason"],"staff_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "cash_movements_booking_id_fkey"
      columns: ["booking_id"]
isOneToOne: false
      referencedRelation: "bookings"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "cash_movements_staff_id_fkey"
      columns: ["staff_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"customer_documents": {
                  Row: {
                    "created_at": string,"deleted_at": string | null,"id": string,"kind": Database["public"]['Enums']["doc_kind"],"storage_path": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"deleted_at"?: string | null,"id"?: string,"kind": Database["public"]['Enums']["doc_kind"],"storage_path": string,"user_id"?: string
                  }
                  Update: {
                    "created_at"?: string,"deleted_at"?: string | null,"id"?: string,"kind"?: Database["public"]['Enums']["doc_kind"],"storage_path"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "customer_documents_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"customer_profiles": {
                  Row: {
                    "blocked": boolean,"created_at": string,"date_of_birth": string,"licence_expiry": string,"licence_foreign": boolean,"nationality": string,"passport_expiry": string,"passport_number": string,"terms_accepted_at": string | null,"terms_version": string | null,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "blocked"?: boolean,"created_at"?: string,"date_of_birth": string,"licence_expiry": string,"licence_foreign"?: boolean,"nationality": string,"passport_expiry": string,"passport_number": string,"terms_accepted_at"?: string | null,"terms_version"?: string | null,"updated_at"?: string,"user_id"?: string
                  }
                  Update: {
                    "blocked"?: boolean,"created_at"?: string,"date_of_birth"?: string,"licence_expiry"?: string,"licence_foreign"?: boolean,"nationality"?: string,"passport_expiry"?: string,"passport_number"?: string,"terms_accepted_at"?: string | null,"terms_version"?: string | null,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "customer_profiles_user_id_fkey"
      columns: ["user_id"]
isOneToOne: true
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"inspections": {
                  Row: {
                    "booking_id": string,"created_at": string,"created_by": string | null,"fuel": Database["public"]['Enums']["fuel_level"],"has_damage": boolean,"id": string,"kind": Database["public"]['Enums']["inspection_kind"],"notes": string | null,"odometer_km": number,"photo_paths": (string)[]
                  }
                  ComputedFields: never
                  Insert: {
                    "booking_id": string,"created_at"?: string,"created_by"?: string | null,"fuel": Database["public"]['Enums']["fuel_level"],"has_damage"?: boolean,"id"?: string,"kind": Database["public"]['Enums']["inspection_kind"],"notes"?: string | null,"odometer_km": number,"photo_paths"?: (string)[]
                  }
                  Update: {
                    "booking_id"?: string,"created_at"?: string,"created_by"?: string | null,"fuel"?: Database["public"]['Enums']["fuel_level"],"has_damage"?: boolean,"id"?: string,"kind"?: Database["public"]['Enums']["inspection_kind"],"notes"?: string | null,"odometer_km"?: number,"photo_paths"?: (string)[]
                  }
                  Relationships: [
                    {
      foreignKeyName: "inspections_booking_id_fkey"
      columns: ["booking_id"]
isOneToOne: false
      referencedRelation: "bookings"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "inspections_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"maintenance_windows": {
                  Row: {
                    "booking_id": string | null,"car_id": string,"closed_at": string | null,"closed_by": string | null,"created_at": string,"expected_end_at": string | null,"id": string,"opened_by": string | null,"reason": string | null,"starts_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "booking_id"?: string | null,"car_id": string,"closed_at"?: string | null,"closed_by"?: string | null,"created_at"?: string,"expected_end_at"?: string | null,"id"?: string,"opened_by"?: string | null,"reason"?: string | null,"starts_at"?: string
                  }
                  Update: {
                    "booking_id"?: string | null,"car_id"?: string,"closed_at"?: string | null,"closed_by"?: string | null,"created_at"?: string,"expected_end_at"?: string | null,"id"?: string,"opened_by"?: string | null,"reason"?: string | null,"starts_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "maintenance_windows_booking_id_fkey"
      columns: ["booking_id"]
isOneToOne: false
      referencedRelation: "bookings"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "maintenance_windows_car_id_fkey"
      columns: ["car_id"]
isOneToOne: false
      referencedRelation: "car_catalogue"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "maintenance_windows_car_id_fkey"
      columns: ["car_id"]
isOneToOne: false
      referencedRelation: "cars"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "maintenance_windows_closed_by_fkey"
      columns: ["closed_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "maintenance_windows_opened_by_fkey"
      columns: ["opened_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"profiles": {
                  Row: {
                    "created_at": string,"email": string | null,"full_name": string | null,"id": string,"is_active": boolean,"locale": Database["public"]['Enums']["app_locale"],"phone": string | null,"role": Database["public"]['Enums']["app_role"],"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"email"?: string | null,"full_name"?: string | null,"id": string,"is_active"?: boolean,"locale"?: Database["public"]['Enums']["app_locale"],"phone"?: string | null,"role"?: Database["public"]['Enums']["app_role"],"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"email"?: string | null,"full_name"?: string | null,"id"?: string,"is_active"?: boolean,"locale"?: Database["public"]['Enums']["app_locale"],"phone"?: string | null,"role"?: Database["public"]['Enums']["app_role"],"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"security_deposits": {
                  Row: {
                    "amount_sen": number,"booking_id": string,"deducted_sen": number | null,"deduction_reason": string | null,"id": string,"method": Database["public"]['Enums']["money_method"],"returned_at": string | null,"returned_by": string | null,"returned_sen": number | null,"taken_at": string,"taken_by": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "amount_sen": number,"booking_id": string,"deducted_sen"?: number | null,"deduction_reason"?: string | null,"id"?: string,"method": Database["public"]['Enums']["money_method"],"returned_at"?: string | null,"returned_by"?: string | null,"returned_sen"?: number | null,"taken_at"?: string,"taken_by"?: string | null
                  }
                  Update: {
                    "amount_sen"?: number,"booking_id"?: string,"deducted_sen"?: number | null,"deduction_reason"?: string | null,"id"?: string,"method"?: Database["public"]['Enums']["money_method"],"returned_at"?: string | null,"returned_by"?: string | null,"returned_sen"?: number | null,"taken_at"?: string,"taken_by"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "security_deposits_booking_id_fkey"
      columns: ["booking_id"]
isOneToOne: true
      referencedRelation: "bookings"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "security_deposits_returned_by_fkey"
      columns: ["returned_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "security_deposits_taken_by_fkey"
      columns: ["taken_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"settings": {
                  Row: {
                    "approval_reminder_min": number,"force_manual_approval": boolean,"id": number,"kyc_retention_days": number,"late_grace_min": number,"min_age": number,"no_show_grace_min": number,"pickup_reminder_hours": number,"return_reminder_hours": number,"turnaround_min": number,"updated_at": string,"updated_by": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "approval_reminder_min"?: number,"force_manual_approval"?: boolean,"id"?: number,"kyc_retention_days"?: number,"late_grace_min"?: number,"min_age"?: number,"no_show_grace_min"?: number,"pickup_reminder_hours"?: number,"return_reminder_hours"?: number,"turnaround_min"?: number,"updated_at"?: string,"updated_by"?: string | null
                  }
                  Update: {
                    "approval_reminder_min"?: number,"force_manual_approval"?: boolean,"id"?: number,"kyc_retention_days"?: number,"late_grace_min"?: number,"min_age"?: number,"no_show_grace_min"?: number,"pickup_reminder_hours"?: number,"return_reminder_hours"?: number,"turnaround_min"?: number,"updated_at"?: string,"updated_by"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "settings_updated_by_fkey"
      columns: ["updated_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                }
          }
          Views: {
            "car_catalogue": {
                  Row: {
                    "colour": string | null,"cover_photo_path": string | null,"daily_rate_sen": number,"fuel_type": string,"id": string,"late_fee_per_hour_sen": number,"make": string,"model": string,"photo_paths": (string)[] | null,"seats": number,"security_deposit_sen": number,"transmission": Database["public"]['Enums']["transmission"],"year": number
                  }
                  ComputedFields: never
                  Insert: {
                           "colour"?: string | null,"cover_photo_path"?: string | null,"daily_rate_sen"?: number | null,"fuel_type"?: string | null,"id"?: string | null,"late_fee_per_hour_sen"?: number | null,"make"?: string | null,"model"?: string | null,"photo_paths"?: never,"seats"?: number | null,"security_deposit_sen"?: number | null,"transmission"?: Database["public"]['Enums']["transmission"] | null,"year"?: number | null
                         }
                        Update: {
                           "colour"?: string | null,"cover_photo_path"?: string | null,"daily_rate_sen"?: number | null,"fuel_type"?: string | null,"id"?: string | null,"late_fee_per_hour_sen"?: number | null,"make"?: string | null,"model"?: string | null,"photo_paths"?: never,"seats"?: number | null,"security_deposit_sen"?: number | null,"transmission"?: Database["public"]['Enums']["transmission"] | null,"year"?: number | null
                         }
                        Relationships: [
                    
                  ]
                }
          }
          Functions: {
            "approve_booking":
{ Args: { "p_booking_id": string,"p_note"?: string }; Returns: undefined
                           },
"auth_role":
{ Args: Record<PropertyKey, never>; Returns: Database["public"]['Enums']["app_role"]
                           },
"back_in_service":
{ Args: { "p_car_id": string }; Returns: undefined
                           },
"cancel_booking":
{ Args: { "p_booking_id": string,"p_note"?: string }; Returns: undefined
                           },
"cash_summary":
{ Args: { "p_day": string }; Returns: {
              "cash_in_sen": number,"cash_out_sen": number,"deposits_held": number,"deposits_held_cash_sen": number,"deposits_held_transfer_sen": number,"movements": number,"net_cash_sen": number,"transfer_in_sen": number,"transfer_out_sen": number
            }[]
                           },
"clear_car_unavailable":
{ Args: { "p_booking_id": string }; Returns: undefined
                           },
"create_booking":
{ Args: { "p_car_id": string,"p_pickup": string,"p_return": string }; Returns: {
              "flag_reasons": (string)[],"id": string,"ref": string,"status": Database["public"]['Enums']["booking_status"]
            }[]
                           },
"custom_access_token_hook":
{ Args: { "event": Json }; Returns: Json
                           },
"default_branch_id":
{ Args: Record<PropertyKey, never>; Returns: string
                           },
"evaluate_auto_approval":
{ Args: { "p_customer": string,"p_pickup": string,"p_return": string }; Returns: (string)[]
                           },
"hand_over":
{ Args: { "p_booking_id": string,"p_cash_received_sen": number,"p_deposit_method": Database["public"]['Enums']["money_method"],"p_documents_checked": boolean,"p_fuel": Database["public"]['Enums']["fuel_level"],"p_notes"?: string,"p_odometer_km": number,"p_photo_paths": (string)[] }; Returns: undefined
                           },
"is_admin_mfa":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"is_live_booking_status":
{ Args: { "p_status": Database["public"]['Enums']["booking_status"] }; Returns: boolean
                           },
"is_staff":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"late_fee_sen":
{ Args: { "p_actual": string,"p_due": string,"p_fee_per_hour_sen": number,"p_grace_min": number }; Returns: number
                           },
"mark_overdue":
{ Args: { "p_now"?: string }; Returns: number
                           },
"mark_returned":
{ Args: { "p_booking_id": string,"p_cash_collected_sen": number,"p_damage_fee_sen": number,"p_deposit_returned_sen": number,"p_fuel": Database["public"]['Enums']["fuel_level"],"p_has_damage": boolean,"p_notes"?: string,"p_odometer_km": number,"p_photo_paths": (string)[],"p_returned_at": string,"p_waive_late_fee": boolean }; Returns: undefined
                           },
"myt_date":
{ Args: { "p_at": string }; Returns: string
                           },
"new_booking_ref":
{ Args: Record<PropertyKey, never>; Returns: string
                           },
"no_show_cancel":
{ Args: { "p_now"?: string }; Returns: number
                           },
"price_booking":
{ Args: { "p_car_id": string,"p_pickup": string,"p_return": string }; Returns: {
              "daily_rate_sen": number,"days": number,"due_at_pickup_sen": number,"rental_sen": number,"security_deposit_sen": number
            }[]
                           },
"public_settings":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"reassign_car":
{ Args: { "p_booking_id": string,"p_car_id": string }; Returns: undefined
                           },
"reject_booking":
{ Args: { "p_booking_id": string,"p_note": string }; Returns: undefined
                           },
"rental_days":
{ Args: { "p_grace_min": number,"p_pickup": string,"p_return": string }; Returns: number
                           },
"return_quote":
{ Args: { "p_booking_id": string,"p_returned_at": string }; Returns: {
              "deposit_method": Database["public"]['Enums']["money_method"],"deposit_sen": number,"handover_odometer_km": number,"late_fee_sen": number,"late_minutes": number
            }[]
                           },
"search_available_cars":
{ Args: { "p_now"?: string,"p_pickup": string,"p_return": string }; Returns: {
              "colour": string,"cover_photo_path": string,"daily_rate_sen": number,"days": number,"due_at_pickup_sen": number,"fuel_type": string,"id": string,"late_fee_per_hour_sen": number,"make": string,"model": string,"photo_paths": (string)[],"rental_sen": number,"seats": number,"security_deposit_sen": number,"transmission": Database["public"]['Enums']["transmission"],"year": number
            }[]
                           },
"send_to_service":
{ Args: { "p_car_id": string,"p_expected_end_at"?: string,"p_reason": string }; Returns: number
                           },
"set_car_active":
{ Args: { "p_active": boolean,"p_car_id": string }; Returns: undefined
                           },
"set_car_pricing":
{ Args: { "p_car_id": string,"p_daily_rate_sen": number,"p_late_fee_per_hour_sen": number,"p_security_deposit_sen": number }; Returns: undefined
                           },
"set_user_role":
{ Args: { "p_role": Database["public"]['Enums']["app_role"],"p_user_id": string }; Returns: undefined
                           },
"swap_options":
{ Args: { "p_booking_id": string }; Returns: {
              "daily_rate_sen": number,"id": string,"make": string,"model": string,"plate": string,"same_model": boolean,"seats": number,"transmission": Database["public"]['Enums']["transmission"]
            }[]
                           },
"update_settings":
{ Args: { "p_changes": Json }; Returns: {
              "approval_reminder_min": number,
"force_manual_approval": boolean,
"id": number,
"kyc_retention_days": number,
"late_grace_min": number,
"min_age": number,
"no_show_grace_min": number,
"pickup_reminder_hours": number,
"return_reminder_hours": number,
"turnaround_min": number,
"updated_at": string,
"updated_by": string | null
            }
                          SetofOptions: {
        from: "*"
        to: "settings"
        isOneToOne: true
        isSetofReturn: false
      } }
          }
          Enums: {
            "app_locale": "en"|"ar","app_role": "customer"|"staff"|"admin","booking_status": "pending_payment"|"flagged"|"confirmed"|"on_rent"|"overdue"|"returned"|"closed"|"cancelled","cancel_reason": "no_show"|"customer"|"staff"|"rejected"|"payment_timeout","car_status": "available"|"on_rent"|"maintenance","cash_direction": "in"|"out","cash_reason": "rental"|"deposit_taken"|"deposit_returned"|"late_fee"|"damage"|"float_adjust","doc_kind": "passport"|"licence_front"|"licence_back"|"idp","fuel_level": "empty"|"quarter"|"half"|"three_quarters"|"full","inspection_kind": "handover"|"return","money_method": "cash"|"transfer","payment_method": "cash"|"online","payment_status": "unpaid"|"deposit_paid"|"paid"|"refund_due"|"refunded","transmission": "auto"|"manual"
          }
          CompositeTypes: {
            [_ in never]: never
          }
        }
}

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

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
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
  ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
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
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
    : never = never
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
    : never = never
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
  ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
  : never

export const Constants = {
  "public": {
          Enums: {
            "app_locale": ["en", "ar"],"app_role": ["customer", "staff", "admin"],"booking_status": ["pending_payment", "flagged", "confirmed", "on_rent", "overdue", "returned", "closed", "cancelled"],"cancel_reason": ["no_show", "customer", "staff", "rejected", "payment_timeout"],"car_status": ["available", "on_rent", "maintenance"],"cash_direction": ["in", "out"],"cash_reason": ["rental", "deposit_taken", "deposit_returned", "late_fee", "damage", "float_adjust"],"doc_kind": ["passport", "licence_front", "licence_back", "idp"],"fuel_level": ["empty", "quarter", "half", "three_quarters", "full"],"inspection_kind": ["handover", "return"],"money_method": ["cash", "transfer"],"payment_method": ["cash", "online"],"payment_status": ["unpaid", "deposit_paid", "paid", "refund_due", "refunded"],"transmission": ["auto", "manual"]
          }
        }
} as const
