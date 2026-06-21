import type { CommentPinPayload } from '../../../src/types/comment-pin-payload'
import type { CommentVisibilityScope } from './types'

export function applyCommentVisibilityScope(
  sourceComments: CommentPinPayload[],
  scope: CommentVisibilityScope,
): CommentPinPayload[] {
  return sourceComments.filter(comment => {
    if (comment.isPastVersion && !scope.past) {
      return false
    }
    if (comment.isResolved && !scope.resolved) {
      return false
    }
    return true
  })
}
