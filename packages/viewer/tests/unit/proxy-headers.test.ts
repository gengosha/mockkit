import { describe, expect, it } from 'vitest'
import { applyProxyTargetHeaders, VIEWER_ORIGIN_HEADER } from '../../src/lib/proxy-headers'

const target = new URL('http://localhost:8000/register')
const viewerOrigin = 'http://localhost:8787'

function apply(originalReferer: string | null): Headers {
  const headers = new Headers({ host: 'localhost:8787', origin: viewerOrigin })
  applyProxyTargetHeaders(headers, target, viewerOrigin, originalReferer)
  return headers
}

describe('applyProxyTargetHeaders', () => {
  it('points host and origin at the upstream and passes the viewer origin', () => {
    const headers = apply(null)

    expect(headers.get('host')).toBe('localhost:8000')
    expect(headers.get('origin')).toBe('http://localhost:8000')
    expect(headers.get(VIEWER_ORIGIN_HEADER)).toBe('http://localhost:8787')
  })

  it('uses the target URL as the referer when there is none', () => {
    expect(apply(null).get('referer')).toBe('http://localhost:8000/register')
  })

  it('moves a referer from a page of the site to the upstream, keeping its path and query', () => {
    expect(apply('http://localhost:8787/users?page=2').get('referer')).toBe('http://localhost:8000/users?page=2')
  })

  it('does not pass referers from the viewer itself or from other origins', () => {
    expect(apply('http://localhost:8787/~/sites').get('referer')).toBe('http://localhost:8000/register')
    expect(apply('http://localhost:8787/~').get('referer')).toBe('http://localhost:8000/register')
    expect(apply('https://example.com/page').get('referer')).toBe('http://localhost:8000/register')
    expect(apply('not a url').get('referer')).toBe('http://localhost:8000/register')
  })

  it('overwrites a viewer origin header sent by the client', () => {
    const headers = new Headers({ [VIEWER_ORIGIN_HEADER]: 'http://evil.example' })
    applyProxyTargetHeaders(headers, target, viewerOrigin, null)

    expect(headers.get(VIEWER_ORIGIN_HEADER)).toBe('http://localhost:8787')
  })
})
