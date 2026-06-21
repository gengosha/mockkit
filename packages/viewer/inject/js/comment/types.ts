import type { CommentPinPayload } from '../../../src/types/comment-pin-payload'

export type ResolvedComment = {
  comment: CommentPinPayload
  anchor: Element
  isSelectorFallback: boolean
}

export type CommentVisibilityScope = {
  past: boolean
  resolved: boolean
}

export type CommentController = {
  setComments: (comments: CommentPinPayload[]) => void
  setCommentVisibility: (visible: boolean) => void
  setCommentVisibilityScope: (scope: CommentVisibilityScope) => void
  openCommentPopup: (commentId: string) => void
}
