export function focusCommentPin(commentId: string, scheduleRender: () => void, retryCount: number): void {
  const escapedCommentId =
    typeof CSS !== 'undefined' && typeof CSS.escape === 'function' ? CSS.escape(commentId) : commentId
  const pin = document.querySelector(`[data-mockkit-comment-pin="true"][data-comment-id="${escapedCommentId}"]`)
  if (!(pin instanceof HTMLDivElement)) {
    if (retryCount <= 0) {
      return
    }
    scheduleRender()
    window.setTimeout(() => {
      focusCommentPin(commentId, scheduleRender, retryCount - 1)
    }, 120)
    return
  }
  pin.focus()
  pin.dispatchEvent(new Event('mouseenter'))
}
