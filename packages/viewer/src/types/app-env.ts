import type { SupabaseClient } from '@supabase/supabase-js'

export type AppBindings = {
  DEFAULT_UPSTREAM: string
  FRONTEND_URL?: string
  SUPABASE_URL?: string
  SUPABASE_ANON_KEY?: string
  SITE_UPLOADS_BUCKET: {
    get(key: string): Promise<any>
  }
}

export type AppVariables = {
  supabase?: SupabaseClient
  accessToken?: string
  siteOrganizationId?: string
}

export type AppEnv = {
  Bindings: AppBindings
  Variables: AppVariables
}
