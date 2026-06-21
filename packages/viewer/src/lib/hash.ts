const SITE_HASH_PATTERN =
  /^#siteId=(?<siteId>[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12});siteVersion=(?<siteVersion>\d+)$/i

export function parseSiteHash(hash: string): { siteId: string; siteVersion: number } | null {
  const match = hash.match(SITE_HASH_PATTERN)
  console.log('[parseSiteHash] match', match, hash)
  if (!match?.groups) {
    return null
  }

  const siteId = match.groups.siteId
  const siteVersion = match.groups.siteVersion ? Number.parseInt(match.groups.siteVersion, 10) : undefined
  if (!siteId || !siteVersion || Number.isNaN(siteVersion)) {
    return null
  }

  return { siteId, siteVersion }
}
