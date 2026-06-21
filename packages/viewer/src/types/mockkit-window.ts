import type { CommentPinPayload } from './comment-pin-payload'
import type { DevNotePinPayload } from './dev-note-pin-payload'

export type MockkitWindow = Window & {
  __mockkit?: {
    setInspectorMode?: (enabled: boolean) => void
    setCommentRelocateTarget?: (commentId: string | null) => void
    openCommentPopup?: (commentId: string) => void
    setComments?: (comments: CommentPinPayload[]) => void
    setCommentVisibility?: (visible: boolean) => void
    setCommentVisibilityScope?: (scope: { past: boolean; resolved: boolean }) => void
    setNoteVisibility?: (visible: boolean) => void
    listDevNotes?: () => DevNotePinPayload[]
    openDevNotePopup?: (noteId: string) => void
    setLocale?: (locale: string) => void
  }
}
