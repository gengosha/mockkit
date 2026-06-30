export function focusNotePin(noteId: string, scheduleRender: () => void, retryCount: number): void {
  const escapedNoteId = typeof CSS !== 'undefined' && typeof CSS.escape === 'function' ? CSS.escape(noteId) : noteId
  const pin = document.querySelector(`[data-mockkit-pin="true"][data-note-id="${escapedNoteId}"]`)
  if (!(pin instanceof HTMLDivElement)) {
    if (retryCount <= 0) {
      return
    }
    scheduleRender()
    window.setTimeout(() => {
      focusNotePin(noteId, scheduleRender, retryCount - 1)
    }, 120)
    return
  }
  pin.focus()
  pin.dispatchEvent(new Event('mouseenter'))
}
