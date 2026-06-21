import { Hono } from 'hono'
import { supabaseBrowserConfigController } from './controllers/supabase-browser-config-controller'
import { wildcardController } from './controllers/wildcard-controller'
import { siteAccessMiddleware } from './middlewares/site-access-middleware'
import type { AppEnv } from './types/app-env'

export const routes = new Hono<AppEnv>()

routes.use('*', siteAccessMiddleware)

routes.get('/~', c => c.redirect('/~/'))
routes.get('/~dashboard', c => c.redirect('/~dashboard/'))
routes.get('/~dashboard/*', c => c.render(<div id="app" />))
routes.get('/~supabase-browser-config', supabaseBrowserConfigController)
routes.get('/~/*', c => c.render(<div id="app" />))

routes.all('*', wildcardController)
