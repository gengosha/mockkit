import { camelizeKeys } from '../../lib/camelize-keys'
import { getSupabaseBrowserClient } from '../composables/useSupabaseBrowserClient'

export type UserProfileSummary = {
  name: string
  avatarUrl: string | null
}

export async function getUserProfilesByIds(userIds: string[]): Promise<Map<string, UserProfileSummary> | null> {
  if (userIds.length === 0) {
    return new Map()
  }

  const supabase = await getSupabaseBrowserClient()
  if (!supabase) {
    return null
  }

  const { data, error } = await supabase
    .from('user_profiles')
    .select('user_id, name, avatar_url')
    .in('user_id', userIds)
  if (error || !data) {
    return null
  }

  const userProfileById = new Map<string, UserProfileSummary>()
  const camelizedRows = camelizeKeys(data)
  camelizedRows.forEach((row: unknown) => {
    if (!row || typeof row !== 'object') {
      return
    }
    const userId = Reflect.get(row, 'userId')
    const name = Reflect.get(row, 'name')
    const avatarUrl = Reflect.get(row, 'avatarUrl')
    if (typeof userId === 'string' && typeof name === 'string' && name.trim()) {
      userProfileById.set(userId, {
        name,
        avatarUrl: typeof avatarUrl === 'string' && avatarUrl.trim().length > 0 ? avatarUrl : null,
      })
    }
  })

  return userProfileById
}
