import type { CommentPinPayload } from '../../../src/types/comment-pin-payload'

function postMessageToParent(payload: Record<string, unknown>): void {
  window.parent.postMessage(payload, '*')
}

export function postRefreshRequest(reason: string): void {
  postMessageToParent({
    type: 'mockkit:refresh-request',
    reason,
  })
}

export function postCommentResolve(comment: CommentPinPayload): void {
  postMessageToParent({
    type: 'mockkit:comment:resolve',
    id: comment.id,
    resolved: !comment.isResolved,
  })
}

export function postCommentEdit(target: 'parent' | 'reply', id: string, value: string): void {
  postMessageToParent({
    type: 'mockkit:comment:edit',
    target,
    id,
    comment: value,
  })
}

export function postCommentRelocateStart(commentId: string): void {
  postMessageToParent({
    type: 'mockkit:comment:relocate:start',
    id: commentId,
  })
}

export function postCommentDelete(target: 'parent' | 'reply', id: string): void {
  postMessageToParent({
    type: 'mockkit:comment:delete',
    target,
    id,
  })
}

export function postCommentReply(parentId: string, value: string): void {
  postMessageToParent({
    type: 'mockkit:comment:reply',
    parentId,
    comment: value,
  })
}
