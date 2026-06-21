export type DevNotePinKind = 'mk-note' | 'validation-note' | 'data-note'

export type DevNotePinPayload = {
  id: string
  kind: DevNotePinKind
  label: string
  content: string
}
