export type TrailingSlashNormalizationMode = 'append' | 'remove' | 'preserve'

export function resolvePathFromUrl(rawUrl: string): string | null {
  try {
    const url = new URL(rawUrl, window.location.href)
    return `${url.pathname}${url.search}${url.hash}`
  } catch {
    return null
  }
}

export function normalizePathTrailingSlash(path: string, mode: TrailingSlashNormalizationMode): string {
  if (mode === 'preserve') {
    return path
  }

  const hashStart = path.indexOf('#')
  const withoutHash = hashStart >= 0 ? path.slice(0, hashStart) : path
  const hashPart = hashStart >= 0 ? path.slice(hashStart) : ''

  const queryStart = withoutHash.indexOf('?')
  const pathname = queryStart >= 0 ? withoutHash.slice(0, queryStart) : withoutHash
  const queryPart = queryStart >= 0 ? withoutHash.slice(queryStart) : ''

  let normalizedPathname = pathname
  if (mode === 'append') {
    if (!normalizedPathname.endsWith('/')) {
      normalizedPathname = `${normalizedPathname}/`
    }
  } else if (mode === 'remove') {
    if (normalizedPathname !== '/') {
      normalizedPathname = normalizedPathname.replace(/\/+$/, '')
      if (normalizedPathname.length === 0) {
        normalizedPathname = '/'
      }
    }
  }

  return `${normalizedPathname}${queryPart}${hashPart}`
}
