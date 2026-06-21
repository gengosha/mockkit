import { getSupabaseBrowserClient } from '../composables/useSupabaseBrowserClient'

let currentUserIdCache: string | null | undefined

export async function getCurrentUserId(): Promise<string | null> {
  if (currentUserIdCache !== undefined) {
    return currentUserIdCache
  }

  const supabase = await getSupabaseBrowserClient()
  if (!supabase) {
    currentUserIdCache = null
    return currentUserIdCache
  }

  const { data, error } = await supabase.auth.getUser()
  currentUserIdCache = error || !data.user ? null : data.user.id
  return currentUserIdCache
}
