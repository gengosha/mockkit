import type { DevNotePinPayload } from '../../../src/types/dev-note-pin-payload'

export type NoteSnapshotKind = 'mk-note' | 'validation-note' | 'data-note'

export type NoteSnapshot = {
  kind: NoteSnapshotKind
  note: Element
  parent: HTMLElement
  rectTop: number
  rectLeft: number
  rectWidth: number
  rectHeight: number
  vertical: 'top' | 'middle' | 'bottom'
  horizontal: 'left' | 'center' | 'right'
  depth: 'inside' | 'boundary' | 'outside'
  content: string
}

export type ValidationNoteElement = HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement

export type ValidationConstraint = {
  label: string
  value?: string
  strongOnly?: boolean
}

export type NoteController = {
  setNoteVisibility: (visible: boolean) => void
  listDevNotes: () => DevNotePinPayload[]
  openDevNotePopup: (noteId: string) => void
}
