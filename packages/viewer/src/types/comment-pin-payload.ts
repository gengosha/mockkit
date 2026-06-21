export type CommentReplyPayload = {
  id: string
  content: string
  name: string
  avatarUrl: string | null
  createdAt: string
  canManage: boolean
}

export type CommentPinPayload = {
  id: string
  selector: string
  content: string
  name: string
  avatarUrl: string | null
  color: string
  createdAt: string
  canManage: boolean
  canResolve: boolean
  isPastVersion: boolean
  isResolved: boolean
  replies: CommentReplyPayload[]
}
