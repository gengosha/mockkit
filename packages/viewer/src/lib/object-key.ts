/**
 * Builds the R2 object keys to try, in order, for a request path of a published site.
 *
 * - `/` and paths ending with `/` resolve to `index.html` in that directory.
 * - Paths whose last segment has an extension (e.g. `/app.js`) resolve to that file only.
 * - Extensionless paths (e.g. `/about`) resolve to the file itself, then `about/index.html`,
 *   then `about.html`. Multi-page apps such as Laravel link to pages without a trailing slash,
 *   while static exports usually write them as `about/index.html`.
 *
 * @param prefix Object key prefix of the site version, ending with `/`.
 * @param pathname Request URL pathname.
 * @returns Candidate object keys in lookup order.
 */
export function buildObjectKeyCandidates(prefix: string, pathname: string): string[] {
  const relativePath = pathname.replace(/^\/+/, '')
  if (relativePath === '' || relativePath.endsWith('/')) {
    return [`${prefix}${relativePath}index.html`]
  }

  const lastSegment = relativePath.slice(relativePath.lastIndexOf('/') + 1)
  if (hasExtension(lastSegment)) {
    return [`${prefix}${relativePath}`]
  }

  return [`${prefix}${relativePath}`, `${prefix}${relativePath}/index.html`, `${prefix}${relativePath}.html`]
}

function hasExtension(segment: string): boolean {
  const dotIndex = segment.lastIndexOf('.')
  // A leading dot (e.g. `.well-known`) is part of the name, not an extension.
  return dotIndex > 0 && dotIndex < segment.length - 1
}
