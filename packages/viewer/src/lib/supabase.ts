import { createClient } from '@supabase/supabase-js'
import type { AppBindings } from '../types/app-env'

type SupabaseBindings = Pick<AppBindings, 'SUPABASE_URL' | 'SUPABASE_ANON_KEY'>
type ResolvedSupabaseBindings = {
  SUPABASE_URL: string
  SUPABASE_ANON_KEY: string
}

function ensureSupabaseBindings(bindings: SupabaseBindings): asserts bindings is ResolvedSupabaseBindings {
  const { SUPABASE_URL, SUPABASE_ANON_KEY } = bindings
  if (!SUPABASE_URL || !SUPABASE_ANON_KEY) {
    throw new Error('SUPABASE_URL and SUPABASE_ANON_KEY must be set as Cloudflare Worker bindings.')
  }
}

export const createSupabaseClient = (bindings: SupabaseBindings) => {
  const { SUPABASE_URL, SUPABASE_ANON_KEY } = bindings
  if (!SUPABASE_URL || !SUPABASE_ANON_KEY) {
    return undefined
  }

  return createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  })
}

export const createSupabaseAuthedClient = (bindings: SupabaseBindings, accessToken: string) => {
  ensureSupabaseBindings(bindings)
  const { SUPABASE_URL, SUPABASE_ANON_KEY } = bindings

  return createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
    global: {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    },
  })
}
