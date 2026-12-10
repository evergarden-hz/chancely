
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "public": {
          Tables: {
            "achievements": {
                  Row: {
                    "created_at": string,"date": string | null,"description": string | null,"id": string,"level": Database["public"]['Enums']["opportunity_level"] | null,"opportunity_id": string | null,"proof_file_name": string | null,"proof_file_path": string | null,"result": string | null,"title": string,"type": Database["public"]['Enums']["achievement_type"],"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"date"?: string | null,"description"?: string | null,"id"?: string,"level"?: Database["public"]['Enums']["opportunity_level"] | null,"opportunity_id"?: string | null,"proof_file_name"?: string | null,"proof_file_path"?: string | null,"result"?: string | null,"title": string,"type": Database["public"]['Enums']["achievement_type"],"updated_at"?: string,"user_id": string
                  }
                  Update: {
                    "created_at"?: string,"date"?: string | null,"description"?: string | null,"id"?: string,"level"?: Database["public"]['Enums']["opportunity_level"] | null,"opportunity_id"?: string | null,"proof_file_name"?: string | null,"proof_file_path"?: string | null,"result"?: string | null,"title"?: string,"type"?: Database["public"]['Enums']["achievement_type"],"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "achievements_opportunity_id_fkey"
      columns: ["opportunity_id"]
isOneToOne: false
      referencedRelation: "opportunities"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "achievements_opportunity_id_fkey"
      columns: ["opportunity_id"]
isOneToOne: false
      referencedRelation: "opportunities_public"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "achievements_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "users"
      referencedColumns: ["id"]
    }
                  ]
                },"bot_sessions": {
                  Row: {
                    "key": string,"updated_at": string,"value": NonNullable<Json>
                  }
                  ComputedFields: never
                  Insert: {
                    "key": string,"updated_at"?: string,"value": NonNullable<Json>
                  }
                  Update: {
                    "key"?: string,"updated_at"?: string,"value"?: NonNullable<Json>
                  }
                  Relationships: [
                    
                  ]
                },"dismissed_opportunities": {
                  Row: {
                    "created_at": string,"opportunity_id": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"opportunity_id": string,"user_id": string
                  }
                  Update: {
                    "created_at"?: string,"opportunity_id"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "dismissed_opportunities_opportunity_id_fkey"
      columns: ["opportunity_id"]
isOneToOne: false
      referencedRelation: "opportunities"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "dismissed_opportunities_opportunity_id_fkey"
      columns: ["opportunity_id"]
isOneToOne: false
      referencedRelation: "opportunities_public"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "dismissed_opportunities_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "users"
      referencedColumns: ["id"]
    }
                  ]
                },"job_state": {
                  Row: {
                    "name": string,"state": NonNullable<Json>,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "name": string,"state"?: NonNullable<Json>,"updated_at"?: string
                  }
                  Update: {
                    "name"?: string,"state"?: NonNullable<Json>,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"link_checks": {
                  Row: {
                    "checked_at": string,"error": string | null,"http_status": number | null,"id": number,"ok": boolean,"opportunity_id": string,"url": string
                  }
                  ComputedFields: never
                  Insert: {
                    "checked_at"?: string,"error"?: string | null,"http_status"?: number | null,"id"?: never,"ok": boolean,"opportunity_id": string,"url": string
                  }
                  Update: {
                    "checked_at"?: string,"error"?: string | null,"http_status"?: number | null,"id"?: never,"ok"?: boolean,"opportunity_id"?: string,"url"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "link_checks_opportunity_id_fkey"
      columns: ["opportunity_id"]
isOneToOne: false
      referencedRelation: "opportunities"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "link_checks_opportunity_id_fkey"
      columns: ["opportunity_id"]
isOneToOne: false
      referencedRelation: "opportunities_public"
      referencedColumns: ["id"]
    }
                  ]
                },"notification_log": {
                  Row: {
                    "channel": string,"dedupe_key": string,"error": string | null,"id": number,"kind": string,"opportunity_id": string | null,"sent_at": string,"status": Database["public"]['Enums']["notification_status"],"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "channel"?: string,"dedupe_key": string,"error"?: string | null,"id"?: never,"kind": string,"opportunity_id"?: string | null,"sent_at"?: string,"status"?: Database["public"]['Enums']["notification_status"],"user_id": string
                  }
                  Update: {
                    "channel"?: string,"dedupe_key"?: string,"error"?: string | null,"id"?: never,"kind"?: string,"opportunity_id"?: string | null,"sent_at"?: string,"status"?: Database["public"]['Enums']["notification_status"],"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "notification_log_opportunity_id_fkey"
      columns: ["opportunity_id"]
isOneToOne: false
      referencedRelation: "opportunities"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "notification_log_opportunity_id_fkey"
      columns: ["opportunity_id"]
isOneToOne: false
      referencedRelation: "opportunities_public"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "notification_log_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "users"
      referencedColumns: ["id"]
    }
                  ]
                },"opportunities": {
                  Row: {
                    "age_max": number | null,"age_min": number | null,"application_deadline": string | null,"application_mode": Database["public"]['Enums']["application_mode"],"application_url": string | null,"city": string | null,"cost_type": Database["public"]['Enums']["cost_type"] | null,"country": string | null,"created_at": string,"deadline_note": Json | null,"description": NonNullable<Json>,"eligibility_notes": Json | null,"event_end": string | null,"event_start": string | null,"fee_amount": number | null,"fee_currency": string | null,"format": Database["public"]['Enums']["opportunity_format"] | null,"funding": Database["public"]['Enums']["funding_type"] | null,"grade_max": number | null,"grade_min": number | null,"id": string,"is_recurring": boolean,"language_requirements": Json | null,"last_verified_at": string | null,"level": Database["public"]['Enums']["opportunity_level"],"link_checked_at": string | null,"link_fail_count": number,"link_http_status": number | null,"link_status": Database["public"]['Enums']["link_status"],"min_english_level": Database["public"]['Enums']["english_level"] | null,"official_url": string,"open_to_uzbekistan": boolean,"organizer": string,"search": unknown,"short_description": NonNullable<Json>,"slug": string,"sources": (string)[],"status": Database["public"]['Enums']["publication_status"],"subjects": (Database["public"]['Enums']["subject"])[],"tags": (string)[],"title": NonNullable<Json>,"type": Database["public"]['Enums']["opportunity_type"],"typical_deadline_month": number | null,"updated_at": string,"verification_status": Database["public"]['Enums']["verification_status"]
                  }
                  ComputedFields: never
                  Insert: {
                    "age_max"?: number | null,"age_min"?: number | null,"application_deadline"?: string | null,"application_mode"?: Database["public"]['Enums']["application_mode"],"application_url"?: string | null,"city"?: string | null,"cost_type"?: Database["public"]['Enums']["cost_type"] | null,"country"?: string | null,"created_at"?: string,"deadline_note"?: Json | null,"description": NonNullable<Json>,"eligibility_notes"?: Json | null,"event_end"?: string | null,"event_start"?: string | null,"fee_amount"?: number | null,"fee_currency"?: string | null,"format"?: Database["public"]['Enums']["opportunity_format"] | null,"funding"?: Database["public"]['Enums']["funding_type"] | null,"grade_max"?: number | null,"grade_min"?: number | null,"id"?: string,"is_recurring"?: boolean,"language_requirements"?: Json | null,"last_verified_at"?: string | null,"level": Database["public"]['Enums']["opportunity_level"],"link_checked_at"?: string | null,"link_fail_count"?: number,"link_http_status"?: number | null,"link_status"?: Database["public"]['Enums']["link_status"],"min_english_level"?: Database["public"]['Enums']["english_level"] | null,"official_url": string,"open_to_uzbekistan"?: boolean,"organizer": string,"search"?: never,"short_description": NonNullable<Json>,"slug": string,"sources"?: (string)[],"status"?: Database["public"]['Enums']["publication_status"],"subjects"?: (Database["public"]['Enums']["subject"])[],"tags"?: (string)[],"title": NonNullable<Json>,"type": Database["public"]['Enums']["opportunity_type"],"typical_deadline_month"?: number | null,"updated_at"?: string,"verification_status"?: Database["public"]['Enums']["verification_status"]
                  }
                  Update: {
                    "age_max"?: number | null,"age_min"?: number | null,"application_deadline"?: string | null,"application_mode"?: Database["public"]['Enums']["application_mode"],"application_url"?: string | null,"city"?: string | null,"cost_type"?: Database["public"]['Enums']["cost_type"] | null,"country"?: string | null,"created_at"?: string,"deadline_note"?: Json | null,"description"?: NonNullable<Json>,"eligibility_notes"?: Json | null,"event_end"?: string | null,"event_start"?: string | null,"fee_amount"?: number | null,"fee_currency"?: string | null,"format"?: Database["public"]['Enums']["opportunity_format"] | null,"funding"?: Database["public"]['Enums']["funding_type"] | null,"grade_max"?: number | null,"grade_min"?: number | null,"id"?: string,"is_recurring"?: boolean,"language_requirements"?: Json | null,"last_verified_at"?: string | null,"level"?: Database["public"]['Enums']["opportunity_level"],"link_checked_at"?: string | null,"link_fail_count"?: number,"link_http_status"?: number | null,"link_status"?: Database["public"]['Enums']["link_status"],"min_english_level"?: Database["public"]['Enums']["english_level"] | null,"official_url"?: string,"open_to_uzbekistan"?: boolean,"organizer"?: string,"search"?: never,"short_description"?: NonNullable<Json>,"slug"?: string,"sources"?: (string)[],"status"?: Database["public"]['Enums']["publication_status"],"subjects"?: (Database["public"]['Enums']["subject"])[],"tags"?: (string)[],"title"?: NonNullable<Json>,"type"?: Database["public"]['Enums']["opportunity_type"],"typical_deadline_month"?: number | null,"updated_at"?: string,"verification_status"?: Database["public"]['Enums']["verification_status"]
                  }
                  Relationships: [
                    
                  ]
                },"rate_limits": {
                  Row: {
                    "count": number,"key": string,"window_start": string
                  }
                  ComputedFields: never
                  Insert: {
                    "count"?: number,"key": string,"window_start": string
                  }
                  Update: {
                    "count"?: number,"key"?: string,"window_start"?: string
                  }
                  Relationships: [
                    
                  ]
                },"saved_opportunities": {
                  Row: {
                    "created_at": string,"id": string,"notes": string | null,"opportunity_id": string,"remind": boolean,"result": string | null,"status": Database["public"]['Enums']["application_status"],"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"notes"?: string | null,"opportunity_id": string,"remind"?: boolean,"result"?: string | null,"status"?: Database["public"]['Enums']["application_status"],"updated_at"?: string,"user_id": string
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"notes"?: string | null,"opportunity_id"?: string,"remind"?: boolean,"result"?: string | null,"status"?: Database["public"]['Enums']["application_status"],"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "saved_opportunities_opportunity_id_fkey"
      columns: ["opportunity_id"]
isOneToOne: false
      referencedRelation: "opportunities"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "saved_opportunities_opportunity_id_fkey"
      columns: ["opportunity_id"]
isOneToOne: false
      referencedRelation: "opportunities_public"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "saved_opportunities_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "users"
      referencedColumns: ["id"]
    }
                  ]
                },"submissions": {
                  Row: {
                    "comment": string | null,"created_at": string,"id": string,"opportunity_id": string | null,"review_note": string | null,"reviewed_at": string | null,"reviewed_by": string | null,"status": Database["public"]['Enums']["submission_status"],"title": string,"type": Database["public"]['Enums']["opportunity_type"] | null,"url": string,"user_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "comment"?: string | null,"created_at"?: string,"id"?: string,"opportunity_id"?: string | null,"review_note"?: string | null,"reviewed_at"?: string | null,"reviewed_by"?: string | null,"status"?: Database["public"]['Enums']["submission_status"],"title": string,"type"?: Database["public"]['Enums']["opportunity_type"] | null,"url": string,"user_id"?: string | null
                  }
                  Update: {
                    "comment"?: string | null,"created_at"?: string,"id"?: string,"opportunity_id"?: string | null,"review_note"?: string | null,"reviewed_at"?: string | null,"reviewed_by"?: string | null,"status"?: Database["public"]['Enums']["submission_status"],"title"?: string,"type"?: Database["public"]['Enums']["opportunity_type"] | null,"url"?: string,"user_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "submissions_opportunity_id_fkey"
      columns: ["opportunity_id"]
isOneToOne: false
      referencedRelation: "opportunities"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "submissions_opportunity_id_fkey"
      columns: ["opportunity_id"]
isOneToOne: false
      referencedRelation: "opportunities_public"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "submissions_reviewed_by_fkey"
      columns: ["reviewed_by"]
isOneToOne: false
      referencedRelation: "users"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "submissions_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "users"
      referencedColumns: ["id"]
    }
                  ]
                },"users": {
                  Row: {
                    "auth_user_id": string | null,"bot_blocked_at": string | null,"budget_preference": Database["public"]['Enums']["budget_preference"],"created_at": string,"digest_frequency": Database["public"]['Enums']["digest_frequency"],"email": string | null,"english_level": Database["public"]['Enums']["english_level"] | null,"first_name": string | null,"goals": (Database["public"]['Enums']["user_goal"])[],"grade": number | null,"id": string,"interests": (Database["public"]['Enums']["subject"])[],"language": Database["public"]['Enums']["app_language"],"last_seen_at": string | null,"notifications_enabled": boolean,"onboarding_completed_at": string | null,"region": Database["public"]['Enums']["uz_region"] | null,"role": Database["public"]['Enums']["user_role"],"target_countries": (string)[],"telegram_id": number,"telegram_username": string | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "auth_user_id"?: string | null,"bot_blocked_at"?: string | null,"budget_preference"?: Database["public"]['Enums']["budget_preference"],"created_at"?: string,"digest_frequency"?: Database["public"]['Enums']["digest_frequency"],"email"?: string | null,"english_level"?: Database["public"]['Enums']["english_level"] | null,"first_name"?: string | null,"goals"?: (Database["public"]['Enums']["user_goal"])[],"grade"?: number | null,"id"?: string,"interests"?: (Database["public"]['Enums']["subject"])[],"language"?: Database["public"]['Enums']["app_language"],"last_seen_at"?: string | null,"notifications_enabled"?: boolean,"onboarding_completed_at"?: string | null,"region"?: Database["public"]['Enums']["uz_region"] | null,"role"?: Database["public"]['Enums']["user_role"],"target_countries"?: (string)[],"telegram_id": number,"telegram_username"?: string | null,"updated_at"?: string
                  }
                  Update: {
                    "auth_user_id"?: string | null,"bot_blocked_at"?: string | null,"budget_preference"?: Database["public"]['Enums']["budget_preference"],"created_at"?: string,"digest_frequency"?: Database["public"]['Enums']["digest_frequency"],"email"?: string | null,"english_level"?: Database["public"]['Enums']["english_level"] | null,"first_name"?: string | null,"goals"?: (Database["public"]['Enums']["user_goal"])[],"grade"?: number | null,"id"?: string,"interests"?: (Database["public"]['Enums']["subject"])[],"language"?: Database["public"]['Enums']["app_language"],"last_seen_at"?: string | null,"notifications_enabled"?: boolean,"onboarding_completed_at"?: string | null,"region"?: Database["public"]['Enums']["uz_region"] | null,"role"?: Database["public"]['Enums']["user_role"],"target_countries"?: (string)[],"telegram_id"?: number,"telegram_username"?: string | null,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                }
          }
          Views: {
            "opportunities_public": {
                  Row: {
                    "age_max": number | null,"age_min": number | null,"application_deadline": string | null,"application_mode": Database["public"]['Enums']["application_mode"],"application_url": string | null,"city": string | null,"cost_type": Database["public"]['Enums']["cost_type"] | null,"country": string | null,"created_at": string,"days_left": number | null,"deadline_note": Json | null,"deadline_state": Database["public"]['Enums']["deadline_state"] | null,"description": NonNullable<Json>,"eligibility_notes": Json | null,"event_end": string | null,"event_start": string | null,"fee_amount": number | null,"fee_currency": string | null,"format": Database["public"]['Enums']["opportunity_format"] | null,"funding": Database["public"]['Enums']["funding_type"] | null,"grade_max": number | null,"grade_min": number | null,"id": string,"is_recurring": boolean,"language_requirements": Json | null,"last_verified_at": string | null,"level": Database["public"]['Enums']["opportunity_level"],"link_checked_at": string | null,"link_fail_count": number,"link_http_status": number | null,"link_status": Database["public"]['Enums']["link_status"],"min_english_level": Database["public"]['Enums']["english_level"] | null,"official_url": string,"open_to_uzbekistan": boolean,"organizer": string,"search": unknown,"short_description": NonNullable<Json>,"slug": string,"sources": (string)[],"status": Database["public"]['Enums']["publication_status"],"subjects": (Database["public"]['Enums']["subject"])[],"tags": (string)[],"title": NonNullable<Json>,"type": Database["public"]['Enums']["opportunity_type"],"typical_deadline_month": number | null,"updated_at": string,"verification_status": Database["public"]['Enums']["verification_status"]
                  }
                  ComputedFields: never
                  Insert: {
                           "age_max"?: number | null,"age_min"?: number | null,"application_deadline"?: string | null,"application_mode"?: Database["public"]['Enums']["application_mode"] | null,"application_url"?: string | null,"city"?: string | null,"cost_type"?: Database["public"]['Enums']["cost_type"] | null,"country"?: string | null,"created_at"?: string | null,"days_left"?: never,"deadline_note"?: Json | null,"deadline_state"?: never,"description"?: Json | null,"eligibility_notes"?: Json | null,"event_end"?: string | null,"event_start"?: string | null,"fee_amount"?: number | null,"fee_currency"?: string | null,"format"?: Database["public"]['Enums']["opportunity_format"] | null,"funding"?: Database["public"]['Enums']["funding_type"] | null,"grade_max"?: number | null,"grade_min"?: number | null,"id"?: string | null,"is_recurring"?: boolean | null,"language_requirements"?: Json | null,"last_verified_at"?: string | null,"level"?: Database["public"]['Enums']["opportunity_level"] | null,"link_checked_at"?: string | null,"link_fail_count"?: number | null,"link_http_status"?: number | null,"link_status"?: Database["public"]['Enums']["link_status"] | null,"min_english_level"?: Database["public"]['Enums']["english_level"] | null,"official_url"?: string | null,"open_to_uzbekistan"?: boolean | null,"organizer"?: string | null,"search"?: unknown,"short_description"?: Json | null,"slug"?: string | null,"sources"?: (string)[] | null,"status"?: Database["public"]['Enums']["publication_status"] | null,"subjects"?: (Database["public"]['Enums']["subject"])[] | null,"tags"?: (string)[] | null,"title"?: Json | null,"type"?: Database["public"]['Enums']["opportunity_type"] | null,"typical_deadline_month"?: number | null,"updated_at"?: string | null,"verification_status"?: Database["public"]['Enums']["verification_status"] | null
                         }
                        Update: {
                           "age_max"?: number | null,"age_min"?: number | null,"application_deadline"?: string | null,"application_mode"?: Database["public"]['Enums']["application_mode"] | null,"application_url"?: string | null,"city"?: string | null,"cost_type"?: Database["public"]['Enums']["cost_type"] | null,"country"?: string | null,"created_at"?: string | null,"days_left"?: never,"deadline_note"?: Json | null,"deadline_state"?: never,"description"?: Json | null,"eligibility_notes"?: Json | null,"event_end"?: string | null,"event_start"?: string | null,"fee_amount"?: number | null,"fee_currency"?: string | null,"format"?: Database["public"]['Enums']["opportunity_format"] | null,"funding"?: Database["public"]['Enums']["funding_type"] | null,"grade_max"?: number | null,"grade_min"?: number | null,"id"?: string | null,"is_recurring"?: boolean | null,"language_requirements"?: Json | null,"last_verified_at"?: string | null,"level"?: Database["public"]['Enums']["opportunity_level"] | null,"link_checked_at"?: string | null,"link_fail_count"?: number | null,"link_http_status"?: number | null,"link_status"?: Database["public"]['Enums']["link_status"] | null,"min_english_level"?: Database["public"]['Enums']["english_level"] | null,"official_url"?: string | null,"open_to_uzbekistan"?: boolean | null,"organizer"?: string | null,"search"?: unknown,"short_description"?: Json | null,"slug"?: string | null,"sources"?: (string)[] | null,"status"?: Database["public"]['Enums']["publication_status"] | null,"subjects"?: (Database["public"]['Enums']["subject"])[] | null,"tags"?: (string)[] | null,"title"?: Json | null,"type"?: Database["public"]['Enums']["opportunity_type"] | null,"typical_deadline_month"?: number | null,"updated_at"?: string | null,"verification_status"?: Database["public"]['Enums']["verification_status"] | null
                         }
                        Relationships: [
                    
                  ]
                }
          }
          Functions: {
            "all_country_codes":
{ Args: { "arr": (string)[] }; Returns: boolean
                           },
"all_http_urls":
{ Args: { "arr": (string)[] }; Returns: boolean
                           },
"check_rate_limit":
{ Args: { "p_key": string,"p_limit": number,"p_window_seconds": number }; Returns: boolean
                           },
"current_app_user_id":
{ Args: Record<PropertyKey, never>; Returns: string
                           },
"deadline_state":
{ Args: { "p_deadline": string,"p_is_recurring": boolean,"p_today"?: string }; Returns: Database["public"]['Enums']["deadline_state"]
                           },
"due_deadline_reminders":
{ Args: { "p_limit"?: number,"p_today"?: string }; Returns: {
              "days_left": number,"deadline": string,"dedupe_key": string,"language": Database["public"]['Enums']["app_language"],"opportunity_id": string,"slug": string,"telegram_id": number,"title": Json,"user_id": string
            }[]
                           },
"is_admin":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"is_http_url":
{ Args: { "u": string }; Returns: boolean
                           },
"is_localized":
{ Args: { "j": Json }; Returns: boolean
                           },
"record_link_check":
{ Args: { "p_error"?: string,"p_http_status"?: number,"p_ok": boolean,"p_opportunity_id": string }; Returns: Database["public"]['Enums']["link_status"]
                           },
"run_daily_maintenance":
{ Args: { "p_today"?: string }; Returns: Json
                           }
          }
          Enums: {
            "achievement_type": "olympiad"|"contest"|"project"|"volunteering"|"course"|"other","app_language": "uz"|"ru"|"en","application_mode": "direct"|"national_selection"|"school_nomination","application_status": "interested"|"preparing"|"submitted"|"result_received","budget_preference": "free_only"|"any","cost_type": "free"|"paid","deadline_state": "open"|"closing_soon"|"awaiting_next_cycle"|"closed"|"no_deadline","digest_frequency": "weekly"|"off","english_level": "none"|"a1"|"a2"|"b1"|"b2"|"c1"|"c2","funding_type": "full"|"partial"|"none","link_status": "ok"|"broken"|"unknown","notification_status": "sent"|"failed","opportunity_format": "online"|"offline"|"hybrid","opportunity_level": "school"|"regional"|"national"|"international","opportunity_type": "olympiad"|"contest_grant"|"summer_program"|"scholarship","publication_status": "draft"|"published"|"archived","subject": "math"|"physics"|"chemistry"|"biology"|"computer_science"|"astronomy"|"geography"|"history"|"economics"|"business"|"social_sciences"|"law"|"languages"|"literature"|"art"|"music"|"engineering"|"robotics"|"environment"|"medicine"|"general","submission_status": "pending"|"approved"|"rejected","user_goal": "olympiads"|"study_abroad"|"summer_schools"|"grants","user_role": "user"|"admin","uz_region": "andijan"|"bukhara"|"fergana"|"jizzakh"|"kashkadarya"|"khorezm"|"namangan"|"navoi"|"samarkand"|"surkhandarya"|"syrdarya"|"tashkent_region"|"tashkent_city"|"karakalpakstan","verification_status": "verified"|"needs_check"|"outdated"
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
            "achievement_type": ["olympiad", "contest", "project", "volunteering", "course", "other"],"app_language": ["uz", "ru", "en"],"application_mode": ["direct", "national_selection", "school_nomination"],"application_status": ["interested", "preparing", "submitted", "result_received"],"budget_preference": ["free_only", "any"],"cost_type": ["free", "paid"],"deadline_state": ["open", "closing_soon", "awaiting_next_cycle", "closed", "no_deadline"],"digest_frequency": ["weekly", "off"],"english_level": ["none", "a1", "a2", "b1", "b2", "c1", "c2"],"funding_type": ["full", "partial", "none"],"link_status": ["ok", "broken", "unknown"],"notification_status": ["sent", "failed"],"opportunity_format": ["online", "offline", "hybrid"],"opportunity_level": ["school", "regional", "national", "international"],"opportunity_type": ["olympiad", "contest_grant", "summer_program", "scholarship"],"publication_status": ["draft", "published", "archived"],"subject": ["math", "physics", "chemistry", "biology", "computer_science", "astronomy", "geography", "history", "economics", "business", "social_sciences", "law", "languages", "literature", "art", "music", "engineering", "robotics", "environment", "medicine", "general"],"submission_status": ["pending", "approved", "rejected"],"user_goal": ["olympiads", "study_abroad", "summer_schools", "grants"],"user_role": ["user", "admin"],"uz_region": ["andijan", "bukhara", "fergana", "jizzakh", "kashkadarya", "khorezm", "namangan", "navoi", "samarkand", "surkhandarya", "syrdarya", "tashkent_region", "tashkent_city", "karakalpakstan"],"verification_status": ["verified", "needs_check", "outdated"]
          }
        }
} as const
