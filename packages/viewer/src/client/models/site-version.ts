import { camelizeKeys } from '../../lib/camelize-keys'
import { getSupabaseBrowserClient } from '../composables/useSupabaseBrowserClient'

export type SiteVersionSummary = {
  id: string
  version: number
}

export async function listSiteVersions(siteId: string): Promise<number[] | null> {
  const supabase = await getSupabaseBrowserClient()
  if (!supabase) {
    return null
  }

  const { data, error } = await supabase
    .from('site_versions')
    .select('version')
    .eq('site_id', siteId)
    .eq('status', 'uploaded')
    .order('version', { ascending: false })

  if (error || !data) {
    return null
  }

  const camelizedRows = camelizeKeys(data)
  const parsedVersions = camelizedRows
    .map((row: { version: unknown }) => row.version)
    .filter((version): version is number => typeof version === 'number' && Number.isInteger(version))

  return parsedVersions.length > 0 ? parsedVersions : null
}

export async function listSiteVersionSummaries(siteId: string): Promise<SiteVersionSummary[] | null> {
  const supabase = await getSupabaseBrowserClient()
  if (!supabase) {
    return null
  }

  const { data, error } = await supabase
    .from('site_versions')
    .select('id, version')
    .eq('site_id', siteId)
    .order('version', { ascending: false })

  if (error || !data) {
    return null
  }

  const camelizedRows = camelizeKeys(data)
  const parsedSummaries = camelizedRows.filter(
    (row: { id: unknown; version: unknown }): row is SiteVersionSummary =>
      typeof row.id === 'string' && typeof row.version === 'number' && Number.isInteger(row.version),
  )

  return parsedSummaries.length > 0 ? parsedSummaries : null
}

export async function getSiteVersionId(siteId: string, version: number): Promise<string | null> {
  const supabase = await getSupabaseBrowserClient()
  if (!supabase) {
    return null
  }

  const { data, error } = await supabase
    .from('site_versions')
    .select('id')
    .eq('site_id', siteId)
    .eq('version', version)
    .maybeSingle()

  if (error || !data) {
    return null
  }

  const camelizedData = camelizeKeys(data)
  return typeof camelizedData.id === 'string' ? camelizedData.id : null
}

export async function deleteSiteVersion(siteId: string, version: number): Promise<boolean> {
  const supabase = await getSupabaseBrowserClient()
  if (!supabase) {
    return false
  }

  const { error } = await supabase
    .from('site_versions')
    .delete()
    .eq('site_id', siteId)
    .eq('version', version)
    .eq('status', 'uploaded')

  return !error
}
