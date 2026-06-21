export type CommentCreateMessageData = {
  type: 'mockkit:comment:create'
  selector: string
  comment: string
}

export type CommentReplyMessageData = {
  type: 'mockkit:comment:reply'
  parentId: string
  comment: string
}

export type CommentDeleteMessageData = {
  type: 'mockkit:comment:delete'
  target: 'parent' | 'reply'
  id: string
}

export type CommentResolveMessageData = {
  type: 'mockkit:comment:resolve'
  id: string
  resolved: boolean
}

export type CommentEditMessageData = {
  type: 'mockkit:comment:edit'
  target: 'parent' | 'reply'
  id: string
  comment: string
}

export type CommentRelocateStartMessageData = {
  type: 'mockkit:comment:relocate:start'
  id: string
}

export type CommentRelocateSelectMessageData = {
  type: 'mockkit:comment:relocate:select'
  id: string
  selector: string
}

export function isCommentCreateMessageData(data: unknown): data is CommentCreateMessageData {
  if (!data || typeof data !== 'object') {
    return false
  }

  const type = Reflect.get(data, 'type')
  const selector = Reflect.get(data, 'selector')
  const comment = Reflect.get(data, 'comment')
  return type === 'mockkit:comment:create' && typeof selector === 'string' && typeof comment === 'string'
}

export function isCommentReplyMessageData(data: unknown): data is CommentReplyMessageData {
  if (!data || typeof data !== 'object') {
    return false
  }

  const type = Reflect.get(data, 'type')
  const parentId = Reflect.get(data, 'parentId')
  const comment = Reflect.get(data, 'comment')
  return type === 'mockkit:comment:reply' && typeof parentId === 'string' && typeof comment === 'string'
}

export function isCommentDeleteMessageData(data: unknown): data is CommentDeleteMessageData {
  if (!data || typeof data !== 'object') {
    return false
  }

  const type = Reflect.get(data, 'type')
  const target = Reflect.get(data, 'target')
  const id = Reflect.get(data, 'id')
  return type === 'mockkit:comment:delete' && (target === 'parent' || target === 'reply') && typeof id === 'string'
}

export function isCommentResolveMessageData(data: unknown): data is CommentResolveMessageData {
  if (!data || typeof data !== 'object') {
    return false
  }

  const type = Reflect.get(data, 'type')
  const id = Reflect.get(data, 'id')
  const resolved = Reflect.get(data, 'resolved')
  return type === 'mockkit:comment:resolve' && typeof id === 'string' && typeof resolved === 'boolean'
}

export function isCommentEditMessageData(data: unknown): data is CommentEditMessageData {
  if (!data || typeof data !== 'object') {
    return false
  }

  const type = Reflect.get(data, 'type')
  const target = Reflect.get(data, 'target')
  const id = Reflect.get(data, 'id')
  const comment = Reflect.get(data, 'comment')
  return (
    type === 'mockkit:comment:edit' &&
    (target === 'parent' || target === 'reply') &&
    typeof id === 'string' &&
    typeof comment === 'string'
  )
}

export function isCommentRelocateStartMessageData(data: unknown): data is CommentRelocateStartMessageData {
  if (!data || typeof data !== 'object') {
    return false
  }

  const type = Reflect.get(data, 'type')
  const id = Reflect.get(data, 'id')
  return type === 'mockkit:comment:relocate:start' && typeof id === 'string'
}

export function isCommentRelocateSelectMessageData(data: unknown): data is CommentRelocateSelectMessageData {
  if (!data || typeof data !== 'object') {
    return false
  }

  const type = Reflect.get(data, 'type')
  const id = Reflect.get(data, 'id')
  const selector = Reflect.get(data, 'selector')
  return type === 'mockkit:comment:relocate:select' && typeof id === 'string' && typeof selector === 'string'
}
