import type { Context } from 'hono'
import type { AppEnv } from '../types/app-env'

export const supabaseBrowserConfigController = (c: Context<AppEnv>) => {
  return c.json({
    url: c.env.SUPABASE_URL,
    anonKey: c.env.SUPABASE_ANON_KEY,
  })
}
