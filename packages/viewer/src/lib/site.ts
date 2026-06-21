import { createSupabaseAuthedClient } from './supabase'

export async function resolveLatestSiteVersion(
  authedSupabase: ReturnType<typeof createSupabaseAuthedClient>,
  siteId: string,
): Promise<number | null> {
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
