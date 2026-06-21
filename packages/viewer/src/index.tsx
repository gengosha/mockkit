import { Hono } from 'hono'
import { createSupabaseClient } from './lib/supabase'
import { renderer } from './renderer'
import { routes } from './routes'
import type { AppEnv } from './types/app-env'

const app = new Hono<AppEnv>()

app.use(renderer)
app.use('*', async (c, next) => {
  c.set('supabase', createSupabaseClient(c.env))
  await next()
})
app.route('/', routes)

export default app
