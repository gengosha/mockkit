import { camelizeKeys } from '../../lib/camelize-keys'
import { getSupabaseBrowserClient } from '../composables/useSupabaseBrowserClient'

export type ParentComment = {
  id: string
  siteVersionId: string
  selector: string
  content: string
  path: string | null
  userId: string | null
  createdAt: string
  resolvedBy: string | null
  resolvedAt: string | null
}

export type ReplyComment = {
  id: string
  parentId: string
  content: string
  userId: string | null
  createdAt: string
}

type CreateCommentInput = {
  siteVersionId: string
  path: string
  selector: string
  content: string
}

type CreateReplyInput = {
  siteVersionId: string
  parentId: string
  content: string
}

type DeleteParentCommentInput = {
  parentCommentId: string
}

type DeleteReplyCommentInput = {
  replyCommentId: string
}

type ResolveParentCommentInput = {
  parentCommentId: string
  resolved: boolean
}

type UpdateParentCommentInput = {
  siteVersionId: string
  parentCommentId: string
  content: string
}

type UpdateReplyCommentInput = {
  siteVersionId: string
  replyCommentId: string
  content: string
}

type RelocateParentCommentInput = {
  siteVersionId: string
  parentCommentId: string
  selector: string
  path: string
}

export async function listParentComments(siteVersionId: string, path: string): Promise<ParentComment[] | null> {
  return listParentCommentsBySiteVersionIds([siteVersionId], path)
}

export async function listParentCommentsBySiteVersionIds(
  siteVersionIds: string[],
  path: string,
): Promise<ParentComment[] | null> {
  if (siteVersionIds.length === 0) {
    return []
  }

  const supabase = await getSupabaseBrowserClient()
  if (!supabase) {
    return null
  }

  const { data, error } = await supabase
    .from('comments')
    .select('id, site_version_id, selector, content, path, parent_id, user_id, created_at, resolved_by, resolved_at')
    .in('site_version_id', siteVersionIds)
    .is('parent_id', null)
    .eq('path', path)
    .order('created_at', { ascending: true })

  if (error || !data) {
    return null
  }

  const camelizedComments = camelizeKeys(data)
  return camelizedComments.filter(
    (
      row: unknown,
    ): row is {
      id: string
      siteVersionId: string
      selector: string | null
      content: string
      path: string | null
      userId: string | null
      createdAt: string
      resolvedBy: string | null
      resolvedAt: string | null
    } => {
      if (!row || typeof row !== 'object') {
        return false
      }
      const id = Reflect.get(row, 'id')
      const siteVersionId = Reflect.get(row, 'siteVersionId')
      const selector = Reflect.get(row, 'selector')
      const content = Reflect.get(row, 'content')
      const rowPath = Reflect.get(row, 'path')
      const userId = Reflect.get(row, 'userId')
      const createdAt = Reflect.get(row, 'createdAt')
      const resolvedBy = Reflect.get(row, 'resolvedBy')
      const resolvedAt = Reflect.get(row, 'resolvedAt')
      return (
        typeof id === 'string' &&
        typeof siteVersionId === 'string' &&
        typeof content === 'string' &&
        typeof selector === 'string' &&
        typeof rowPath === 'string' &&
        typeof createdAt === 'string' &&
        (typeof userId === 'string' || userId === null) &&
        (typeof resolvedBy === 'string' || resolvedBy === null) &&
        (typeof resolvedAt === 'string' || resolvedAt === null)
      )
    },
  )
}

export async function listReplyComments(parentIds: string[]): Promise<ReplyComment[] | null> {
  if (parentIds.length === 0) {
    return []
  }

  const supabase = await getSupabaseBrowserClient()
  if (!supabase) {
    return null
  }

  const { data, error } = await supabase
    .from('comments')
    .select('id, parent_id, content, user_id, created_at')
    .in('parent_id', parentIds)
    .order('created_at', { ascending: false })

  if (error || !data) {
    return null
  }

  return camelizeKeys(data).filter(
    (
      row: unknown,
    ): row is {
      id: string
      parentId: string
      content: string
      userId: string | null
      createdAt: string
    } => {
      if (!row || typeof row !== 'object') {
        return false
      }
      const id = Reflect.get(row, 'id')
      const parentId = Reflect.get(row, 'parentId')
      const content = Reflect.get(row, 'content')
      const userId = Reflect.get(row, 'userId')
      const createdAt = Reflect.get(row, 'createdAt')
      return (
        typeof id === 'string' &&
        typeof parentId === 'string' &&
        typeof content === 'string' &&
        typeof createdAt === 'string' &&
        (typeof userId === 'string' || userId === null)
      )
    },
  )
}

export async function createComment(input: CreateCommentInput): Promise<boolean> {
  const supabase = await getSupabaseBrowserClient()
  if (!supabase) {
    return false
  }

  const { data: authData, error: authError } = await supabase.auth.getUser()
  if (authError || !authData.user) {
    return false
  }

  const { error: insertError } = await supabase.from('comments').insert({
    user_id: authData.user.id,
    site_version_id: input.siteVersionId,
    parent_id: null,
    path: input.path,
    selector: input.selector,
    content: input.content,
  })

  return !insertError
}

export async function createCommentReply(input: CreateReplyInput): Promise<boolean> {
  const supabase = await getSupabaseBrowserClient()
  if (!supabase) {
    return false
  }

  const { data: authData, error: authError } = await supabase.auth.getUser()
  if (authError || !authData.user) {
    return false
  }

  const { error: insertError } = await supabase.from('comments').insert({
    user_id: authData.user.id,
    site_version_id: input.siteVersionId,
    parent_id: input.parentId,
    path: null,
    selector: null,
    content: input.content,
  })

  return !insertError
}

export async function deleteParentComment(input: DeleteParentCommentInput): Promise<boolean> {
  const supabase = await getSupabaseBrowserClient()
  if (!supabase) {
    return false
  }

  const { data: authData, error: authError } = await supabase.auth.getUser()
  if (authError || !authData.user) {
    return false
  }

  const { error: deleteError } = await supabase
    .from('comments')
    .delete()
    .eq('id', input.parentCommentId)
    .eq('user_id', authData.user.id)
    .is('parent_id', null)

  return !deleteError
}

export async function deleteReplyComment(input: DeleteReplyCommentInput): Promise<boolean> {
  const supabase = await getSupabaseBrowserClient()
  if (!supabase) {
    return false
  }

  const { data: authData, error: authError } = await supabase.auth.getUser()
  if (authError || !authData.user) {
    return false
  }

  const { error: deleteError } = await supabase
    .from('comments')
    .delete()
    .eq('id', input.replyCommentId)
    .eq('user_id', authData.user.id)
    .not('parent_id', 'is', null)

  return !deleteError
}

export async function resolveParentComment(input: ResolveParentCommentInput): Promise<boolean> {
  const supabase = await getSupabaseBrowserClient()
  if (!supabase) {
    return false
  }

  const { data, error } = await supabase.rpc('resolve_comment', {
    target_comment_id: input.parentCommentId,
    target_resolved: input.resolved,
  })

  return !error && data === true
}

export async function updateParentComment(input: UpdateParentCommentInput): Promise<boolean> {
  const supabase = await getSupabaseBrowserClient()
  if (!supabase) {
    return false
  }

  const { data: authData, error: authError } = await supabase.auth.getUser()
  if (authError || !authData.user) {
    return false
  }

  const { data: updatedRows, error: updateError } = await supabase
    .from('comments')
    .update({
      site_version_id: input.siteVersionId,
      content: input.content,
    })
    .eq('id', input.parentCommentId)
    .eq('user_id', authData.user.id)
    .is('parent_id', null)
    .select('id')

  return !updateError && Array.isArray(updatedRows) && updatedRows.length > 0
}

export async function updateReplyComment(input: UpdateReplyCommentInput): Promise<boolean> {
  const supabase = await getSupabaseBrowserClient()
  if (!supabase) {
    return false
  }

  const { data: authData, error: authError } = await supabase.auth.getUser()
  if (authError || !authData.user) {
    return false
  }

  const { data: updatedRows, error: updateError } = await supabase
    .from('comments')
    .update({
      site_version_id: input.siteVersionId,
      content: input.content,
    })
    .eq('id', input.replyCommentId)
    .eq('user_id', authData.user.id)
    .not('parent_id', 'is', null)
    .select('id')

  return !updateError && Array.isArray(updatedRows) && updatedRows.length > 0
}

export async function relocateParentComment(input: RelocateParentCommentInput): Promise<boolean> {
  const supabase = await getSupabaseBrowserClient()
  if (!supabase) {
    return false
  }

  const { data: authData, error: authError } = await supabase.auth.getUser()
  if (authError || !authData.user) {
    return false
  }

  const { data: updatedRows, error: updateError } = await supabase
    .from('comments')
    .update({
      site_version_id: input.siteVersionId,
      selector: input.selector,
      path: input.path,
    })
    .eq('id', input.parentCommentId)
    .eq('user_id', authData.user.id)
    .is('parent_id', null)
    .select('id')

  return !updateError && Array.isArray(updatedRows) && updatedRows.length > 0
}
