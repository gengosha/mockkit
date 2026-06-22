import * as base32 from 'hi-base32'
import type { Context } from 'hono'
import { proxy } from 'hono/proxy'
import { B32_SUBDOMAIN_PREFIX, decodeSiteIdBase32, getSubdomain, parseSiteSubdomain } from '../lib/subdomain'
import { createSupabaseAuthedClient } from '../lib/supabase'
import type { AppEnv } from '../types/app-env'

export const wildcardController = async (c: Context<AppEnv>) => {
  const targetUrl = new URL(c.req.url)
  const resolveResult = await resolveRequestTarget(c, targetUrl)

  if (resolveResult.type === 'upstream') {
    targetUrl.protocol = resolveResult.url.protocol
    targetUrl.hostname = resolveResult.url.hostname
    targetUrl.port = resolveResult.url.port

    const proxyHeaders = new Headers(c.req.raw.headers)
    const proxyRequestInit: RequestInit = {
      method: c.req.raw.method,
      headers: proxyHeaders,
    }

    if (c.req.raw.method !== 'GET' && c.req.raw.method !== 'HEAD') {
      proxyRequestInit.body = c.req.raw.body
    }

    const proxyTargetUrls = buildProxyTargetUrls(targetUrl)

    let lastError: unknown
    for (const [index, proxyTargetUrl] of proxyTargetUrls.entries()) {
      applyProxyTargetHeaders(proxyHeaders, proxyTargetUrl)
      if (index > 0) {
        console.info('[wildcard] proxy_attempt_failed_retrying_with_loopback_fallback', {
          original: targetUrl.toString(),
          fallback: proxyTargetUrl.toString(),
        })
      }
      try {
        if (isWebSocketUpgradeRequest(c.req.raw)) {
          return await proxyWebSocketRequest(proxyTargetUrl, proxyRequestInit)
        }
        return await proxy(proxyTargetUrl.toString(), proxyRequestInit)
      } catch (error) {
        lastError = error
      }
    }

    throw lastError
  }

  if (resolveResult.type === 'not_found') {
    return c.notFound()
  }

  if (resolveResult.type === 'bad_request') {
    return resolveResult.response
  }

  return resolveResult.response
}

type ResolveResult =
  | { type: 'upstream'; url: URL }
  | { type: 'r2'; response: Response }
  | { type: 'not_found' }
  | { type: 'bad_request'; response: Response }

async function resolveRequestTarget(c: Context<AppEnv>, targetUrl: URL): Promise<ResolveResult> {
  const hostname = targetUrl.hostname
  const subdomain = getSubdomain(hostname)
  const defaultUpstream = c.env.DEFAULT_UPSTREAM
  const requestContext = {
    hostname,
    pathname: targetUrl.pathname,
    subdomain,
  }

  // 1. no subdomain -> DEFAULT_UPSTREAM
  if (!subdomain) {
    // console.info('[wildcard] route:default_upstream', requestContext)
    return { type: 'upstream', url: new URL(defaultUpstream) }
  }

  // 2. subdomain starts with b32- -> decode right part as upstream URL
  if (subdomain.startsWith(B32_SUBDOMAIN_PREFIX)) {
    const encodedUpstream = subdomain.slice(B32_SUBDOMAIN_PREFIX.length).toUpperCase()
    if (encodedUpstream) {
      try {
        const decodedUpstream = base32.decode(encodedUpstream, true)
        // console.info('[wildcard] route:b32_upstream', {
        //   ...requestContext,
        //   upstreamHostname: new URL(decodedUpstream).hostname,
        // })
        return { type: 'upstream', url: new URL(decodedUpstream) }
      } catch {
        console.warn('[wildcard] b32_upstream_decode_failed', requestContext)
        return {
          type: 'bad_request',
          response: c.json({ error: 'Invalid b32 upstream in subdomain' }, 400),
        }
      }
    }

    console.warn('[wildcard] b32_upstream_missing', requestContext)
    return {
      type: 'bad_request',
      response: c.json({ error: 'Missing b32 upstream in subdomain' }, 400),
    }
  }

  // 3. other subdomains -> resolve site/version and serve from R2
  const parsedSiteSubdomain = parseSiteSubdomain(subdomain)
  if (!parsedSiteSubdomain) {
    console.warn('[wildcard] parse_site_subdomain_failed', requestContext)
    return { type: 'not_found' }
  }

  const siteId = decodeSiteIdBase32(parsedSiteSubdomain.encodedSiteId)
  if (!siteId) {
    console.warn('[wildcard] decode_site_id_failed', {
      ...requestContext,
      encodedSiteId: parsedSiteSubdomain.encodedSiteId,
      requestedVersion: parsedSiteSubdomain.siteVersion,
    })
    return { type: 'not_found' }
  }

  const accessToken = c.get('accessToken')
  if (!accessToken) {
    console.warn('[wildcard] missing_access_token', {
      ...requestContext,
      siteId,
      requestedVersion: parsedSiteSubdomain.siteVersion,
    })
    return { type: 'not_found' }
  }

  const authedSupabase = createSupabaseAuthedClient(c.env, accessToken)
  const siteOrganizationId = c.get('siteOrganizationId')
  if (!siteOrganizationId) {
    console.warn('[wildcard] missing_site_organization_id', {
      ...requestContext,
      siteId,
      requestedVersion: parsedSiteSubdomain.siteVersion,
    })
    return { type: 'not_found' }
  }

  const resolvedVersion = await resolveSiteVersion(authedSupabase, siteId, parsedSiteSubdomain.siteVersion)
  if (!resolvedVersion) {
    console.warn('[wildcard] resolve_site_version_failed', {
      ...requestContext,
      siteId,
      requestedVersion: parsedSiteSubdomain.siteVersion,
      siteOrganizationId,
    })
    return { type: 'not_found' }
  }

  const prefix = `organizations/${siteOrganizationId}/sites/${siteId}/versions/${resolvedVersion}/`
  const key = buildObjectKey(prefix, targetUrl.pathname)
  const object = await c.env.SITE_UPLOADS_BUCKET.get(key)
  if (!object) {
    console.warn('[wildcard] r2_object_not_found', {
      ...requestContext,
      siteId,
      requestedVersion: parsedSiteSubdomain.siteVersion,
      resolvedVersion,
      key,
    })
    return { type: 'not_found' }
  }

  // console.info('[wildcard] r2_object_found', {
  //   ...requestContext,
  //   siteId,
  //   requestedVersion: parsedSiteSubdomain.siteVersion,
  //   resolvedVersion,
  //   key,
  // })

  const headers = new Headers()
  object.writeHttpMetadata(headers)
  if (!headers.has('etag')) {
    headers.set('etag', object.httpEtag)
  }

  return {
    type: 'r2',
    response: new Response(object.body, {
      status: 200,
      headers,
    }),
  }
}

async function resolveSiteVersion(
  authedSupabase: ReturnType<typeof createSupabaseAuthedClient>,
  siteId: string,
  requestedVersion?: number,
): Promise<number | null> {
  if (requestedVersion !== undefined) {
    const { data, error } = await authedSupabase
      .from('site_versions')
      .select('version')
      .eq('site_id', siteId)
      .eq('status', 'uploaded')
      .eq('version', requestedVersion)
      .maybeSingle()
    return error || !data ? null : data.version
  }

  const { data, error } = await authedSupabase
    .from('site_versions')
    .select('version')
    .eq('site_id', siteId)
    .eq('status', 'uploaded')
    .order('version', { ascending: false })
    .limit(1)
    .maybeSingle()

  return error || !data ? null : data.version
}

function buildObjectKey(prefix: string, pathname: string): string {
  const relativePath = pathname.replace(/^\/+/, '')
  const normalizedPath = relativePath === '' || relativePath.endsWith('/') ? `${relativePath}index.html` : relativePath
  return `${prefix}${normalizedPath}`
}

/**
 * When fetching to localhost, the dev server without the --host option may refuse the connection, so generate fallback URLs.
 */
function buildProxyTargetUrls(targetUrl: URL): URL[] {
  if (targetUrl.hostname !== 'localhost') {
    return [new URL(targetUrl.toString())]
  }

  const primaryUrl = new URL(targetUrl.toString())
  const fallbackUrls = buildLoopbackFallbackUrls(targetUrl)
  return [primaryUrl, ...fallbackUrls]
}

function buildLoopbackFallbackUrls(targetUrl: URL): URL[] {
  const pathWithSearchAndHash = `${targetUrl.pathname}${targetUrl.search}${targetUrl.hash}`
  const portSuffix = targetUrl.port ? `:${targetUrl.port}` : ''

  return [
    new URL(`${targetUrl.protocol}//[::1]${portSuffix}${pathWithSearchAndHash}`),
    new URL(`${targetUrl.protocol}//127.0.0.1${portSuffix}${pathWithSearchAndHash}`),
  ]
}

function applyProxyTargetHeaders(proxyHeaders: Headers, proxyTargetUrl: URL): void {
  proxyHeaders.set('origin', proxyTargetUrl.origin)
  proxyHeaders.set('host', proxyTargetUrl.host)
  proxyHeaders.set('referer', proxyTargetUrl.toString())
}

function isWebSocketUpgradeRequest(request: Request): boolean {
  const connectionHeader = request.headers.get('connection')
  const upgradeHeader = request.headers.get('upgrade')

  return connectionHeader?.toLowerCase().includes('upgrade') === true && upgradeHeader?.toLowerCase() === 'websocket'
}

async function proxyWebSocketRequest(proxyTargetUrl: URL, requestInit: RequestInit): Promise<Response> {
  const fetchTargetUrl = toFetchCompatibleUrl(proxyTargetUrl)
  return fetch(fetchTargetUrl.toString(), requestInit)
}

function toFetchCompatibleUrl(url: URL): URL {
  const fetchUrl = new URL(url.toString())
  if (fetchUrl.protocol === 'ws:') {
    fetchUrl.protocol = 'http:'
  } else if (fetchUrl.protocol === 'wss:') {
    fetchUrl.protocol = 'https:'
  }
  return fetchUrl
}
