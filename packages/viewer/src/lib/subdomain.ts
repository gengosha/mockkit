import * as base32 from 'hi-base32'
import { stringify as uuidStringify } from 'uuid'

export const B32_SUBDOMAIN_PREFIX = 'b32-'

const SITE_SUBDOMAIN_PATTERN = /^(?<encodedSiteId>[a-z2-7]+)(?:-(?<siteVersion>\d+))?$/i
const IPV4_ADDRESS_PATTERN = /^(?:\d{1,3}\.){3}\d{1,3}$/

export function getSubdomain(hostname: string): string | null {
  if (isIpv4Address(hostname)) {
    return null
  }

  const labels = hostname.split('.').filter(Boolean)
  if (labels.length === 2 && labels[1] === 'localhost') {
    return labels[0] ?? null
  }

  if (labels.length < 3) {
    return null
  }

  return labels[0] ?? null
}

export function parseSiteSubdomain(subdomain: string): { encodedSiteId: string; siteVersion?: number } | null {
  const match = subdomain.match(SITE_SUBDOMAIN_PATTERN)
  if (!match?.groups) {
    return null
  }

  const encodedSiteId = match.groups.encodedSiteId?.toUpperCase()
  const siteVersion = match.groups.siteVersion ? Number.parseInt(match.groups.siteVersion, 10) : undefined
  if (!encodedSiteId || Number.isNaN(siteVersion)) {
    return null
  }

  return { encodedSiteId, siteVersion }
}

export function decodeSiteIdBase32(encodedSiteId: string): string | null {
  try {
    const decodedBytes = base32.decode.asBytes(encodedSiteId)
    if (decodedBytes.length !== 16) {
      return null
    }

    return uuidStringify(Uint8Array.from(decodedBytes))
  } catch {
    return null
  }
}

function isIpv4Address(hostname: string): boolean {
  if (!IPV4_ADDRESS_PATTERN.test(hostname)) {
    return false
  }

  return hostname.split('.').every(label => {
    const value = Number(label)
    return Number.isInteger(value) && value >= 0 && value <= 255
  })
}
