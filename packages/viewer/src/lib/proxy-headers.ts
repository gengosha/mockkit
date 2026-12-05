/**
 * The header that tells the upstream dev server the origin the browser sees (the viewer's), because the
 * proxy rewrites Host to the upstream. mockkit/laravel uses it to build URLs that stay inside the viewer.
 */
export const VIEWER_ORIGIN_HEADER = 'x-mockkit-origin'

/** Paths under this prefix belong to the viewer itself, not to the proxied site. */
const VIEWER_PATH_PREFIX = '/~'

/**
 * Prepares the headers of a request that the viewer proxies to the upstream dev server.
 *
 * @param viewerOrigin    The origin of the original request, as the browser sees it.
 * @param originalReferer The Referer of the original request, if any.
 */
export function applyProxyTargetHeaders(
  headers: Headers,
  proxyTargetUrl: URL,
  viewerOrigin: string,
  originalReferer: string | null,
): void {
  headers.set('origin', proxyTargetUrl.origin)
  headers.set('host', proxyTargetUrl.host)
  headers.set('referer', makeUpstreamReferer(proxyTargetUrl, viewerOrigin, originalReferer))
  headers.set(VIEWER_ORIGIN_HEADER, viewerOrigin)
}

/**
 * A referer from a page of the proxied site keeps its path and moves to the upstream origin, so that
 * "redirect back" in the upstream returns to that page. Anything else becomes the target URL itself.
 */
function makeUpstreamReferer(proxyTargetUrl: URL, viewerOrigin: string, originalReferer: string | null): string {
  if (originalReferer) {
    try {
      const referer = new URL(originalReferer)
      if (referer.origin === viewerOrigin && !isViewerPath(referer.pathname)) {
        return new URL(`${referer.pathname}${referer.search}`, proxyTargetUrl.origin).toString()
      }
    } catch {
      // An invalid referer is replaced below.
    }
  }

  return proxyTargetUrl.toString()
}

function isViewerPath(pathname: string): boolean {
  return pathname === VIEWER_PATH_PREFIX || pathname.startsWith(`${VIEWER_PATH_PREFIX}/`)
}
