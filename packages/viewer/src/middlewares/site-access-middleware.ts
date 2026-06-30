import type { Context, Next } from 'hono'
import { resolveLatestSiteVersion } from '../lib/site'
import { B32_SUBDOMAIN_PREFIX, decodeSiteIdBase32, getSubdomain, parseSiteSubdomain } from '../lib/subdomain'
import { createSupabaseAuthedClient } from '../lib/supabase'
import type { AppEnv } from '../types/app-env'

export const siteAccessMiddleware = async (c: Context<AppEnv>, next: Next) => {
  const hostname = new URL(c.req.url).hostname
  const subdomain = getSubdomain(hostname)

  // No authentication required if there is no subdomain or
  // if it starts with b32- (subdomain containing an embedded URL)
  if (!subdomain || subdomain.startsWith(B32_SUBDOMAIN_PREFIX)) {
    await next()
    return
  }

  // Return 404 if the format of the Site ID (and version) embedded in the subdomain is invalid
  const parsedSiteSubdomain = parseSiteSubdomain(subdomain)
  if (!parsedSiteSubdomain) {
    return c.notFound()
  }

  // Return 404 if the Site ID is invalid
  const siteId = decodeSiteIdBase32(parsedSiteSubdomain.encodedSiteId)
  if (!siteId) {
    return c.notFound()
  }

  // Redirect to the login page if extraction of the access token from the Supabase cookie fails
  const accessToken = getAccessToken(c)
  if (!accessToken) {
    console.log('[siteAccessMiddleware] missing_access_token', { hostname, subdomain, parsedSiteSubdomain, siteId })
    return createLoginRedirect(c)
  }

  // Get the user from the Supabase database and return 404 if the user is not found
  const authedSupabase = createSupabaseAuthedClient(c.env, accessToken)
  const { data: userData, error: userError } = await authedSupabase.auth.getUser(accessToken)
  if (userError || !userData.user) {
    console.log('[siteAccessMiddleware] missing_user_data', {
      hostname,
      subdomain,
      parsedSiteSubdomain,
      siteId,
      userData,
      userError,
    })
    return createLoginRedirect(c)
  }

  const { data: siteData, error: siteError } = await authedSupabase
    .from('sites')
    .select('id, organization_id')
    .eq('id', siteId)
    .maybeSingle()

  if (siteError || !siteData) {
    return c.notFound()
  }

  // Redirect to the latest version if the version is not specified
  if (parsedSiteSubdomain.siteVersion === undefined) {
    const latestSiteVersion = await resolveLatestSiteVersion(authedSupabase, siteId)
    if (latestSiteVersion === null) {
      return c.notFound()
    }

    const redirectUrl = buildVersionedSubdomainUrl(c.req.url, parsedSiteSubdomain.encodedSiteId, latestSiteVersion)
    return c.redirect(redirectUrl, 302)
  }

  c.set('accessToken', accessToken)
  c.set('siteOrganizationId', siteData.organization_id)
  await next()
}

function getAccessToken(c: Context<AppEnv>): string | null {
  const cookieHeader = c.req.header('cookie')
  if (!cookieHeader) {
    return null
  }

  const cookies = parseCookies(cookieHeader)

  const supabaseAuthTokenCookie = getSupabaseAuthTokenCookie(cookies)
  if (!supabaseAuthTokenCookie) {
    return null
  }

  return extractAccessToken(supabaseAuthTokenCookie)
}

function parseCookies(cookieHeader: string): Map<string, string> {
  const cookies = new Map<string, string>()
  for (const rawCookie of cookieHeader.split(';')) {
    const cookie = rawCookie.trim()
    if (!cookie) {
      continue
    }

    const separatorIndex = cookie.indexOf('=')
    if (separatorIndex <= 0) {
      continue
    }

    const name = cookie.slice(0, separatorIndex)
    const value = cookie.slice(separatorIndex + 1)
    cookies.set(name, decodeCookieValue(value))
  }

  return cookies
}

function getSupabaseAuthTokenCookie(cookies: Map<string, string>): string | null {
  const directCookie = Array.from(cookies.entries()).find(([name]) => /^sb-.+-auth-token$/i.test(name))
  if (directCookie) {
    return directCookie[1]
  }

  const chunkCookies = Array.from(cookies.entries())
    .map(([name, value]) => {
      const match = name.match(/^sb-.+-auth-token\.(\d+)$/i)
      if (!match) {
        return null
      }

      return { index: Number.parseInt(match[1] ?? '', 10), value }
    })
    .filter((chunk): chunk is { index: number; value: string } => chunk !== null)
    .sort((a, b) => a.index - b.index)

  if (chunkCookies.length === 0) {
    return null
  }

  return chunkCookies.map(chunk => chunk.value).join('')
}

function extractAccessToken(rawCookieValue: string): string | null {
  const cookieValue = decodeCookieValue(rawCookieValue)

  const maybeDecodedBase64 = decodeSupabaseBase64Payload(cookieValue)
  if (!maybeDecodedBase64) {
    return null
  }

  return extractAccessTokenFromJson(maybeDecodedBase64)
}

function extractAccessTokenFromJson(value: string): string | null {
  try {
    const parsed = JSON.parse(value) as unknown
    if (Array.isArray(parsed)) {
      const first = parsed[0]
      return typeof first === 'string' ? first : null
    }

    if (parsed && typeof parsed === 'object') {
      const accessToken = Reflect.get(parsed, 'access_token')
      if (typeof accessToken === 'string') {
        return accessToken
      }
    }
  } catch {
    return null
  }

  return null
}

function decodeCookieValue(value: string): string {
  try {
    return decodeURIComponent(value)
  } catch {
    return value
  }
}

function decodeSupabaseBase64Payload(value: string): string | null {
  const match = value.match(/^base64-(.+)$/)
  if (!match?.[1]) {
    return null
  }

  try {
    const normalized = normalizeBase64(match[1])
    return atob(normalized)
  } catch {
    return null
  }
}

function normalizeBase64(value: string): string {
  const base64 = value.replace(/-/g, '+').replace(/_/g, '/')
  const padding = (4 - (base64.length % 4)) % 4
  return `${base64}${'='.repeat(padding)}`
}

function createLoginRedirect(c: Context<AppEnv>): Response {
  const frontendUrl = c.env.FRONTEND_URL
  if (!frontendUrl) {
    return c.text('FRONTEND_URL must be set.', 500)
  }

  const loginUrl = new URL('/login', frontendUrl)
  return c.redirect(loginUrl.toString(), 302)
}

function buildVersionedSubdomainUrl(requestUrl: string, encodedSiteId: string, siteVersion: number): string {
  const url = new URL(requestUrl)
  const hostnameLabels = url.hostname.split('.').filter(Boolean)
  if (hostnameLabels.length > 0) {
    hostnameLabels[0] = `${encodedSiteId}-${siteVersion}`
    url.hostname = hostnameLabels.join('.')
  }

  return url.toString()
}
