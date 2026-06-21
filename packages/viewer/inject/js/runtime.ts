import type { CommentPinPayload } from '../../src/types/comment-pin-payload'
import type { DevNotePinPayload } from '../../src/types/dev-note-pin-payload'

const INJECT_EVENT_NAME = 'mockkit:injected'
const INJECT_ATTR_NAME = 'data-mockkit-injected'
const INIT_FLAG = '__mockkitInjectInitialized__'

type InspectorModeSetter = (enabled: boolean) => void
type CommentRelocateTargetSetter = (commentId: string | null) => void
type CommentPopupOpener = (commentId: string) => void
type CommentsSetter = (comments: CommentPinPayload[]) => void
type CommentVisibilitySetter = (visible: boolean) => void
type CommentVisibilityScopeSetter = (scope: { past: boolean; resolved: boolean }) => void
type NoteVisibilitySetter = (visible: boolean) => void
type DevNotesGetter = () => DevNotePinPayload[]
type DevNotePopupOpener = (noteId: string) => void
type LocaleSetter = (locale: string) => void

type MockkitApi = {
  setInspectorMode: InspectorModeSetter
  setCommentRelocateTarget: CommentRelocateTargetSetter
  openCommentPopup: CommentPopupOpener
  setComments: CommentsSetter
  setCommentVisibility: CommentVisibilitySetter
  setCommentVisibilityScope: CommentVisibilityScopeSetter
  setNoteVisibility: NoteVisibilitySetter
  listDevNotes: DevNotesGetter
  openDevNotePopup: DevNotePopupOpener
  setLocale: LocaleSetter
}

type InjectWindow = Window & {
  [INIT_FLAG]?: boolean
  __mockkit?: Partial<MockkitApi>
}

export const initializeInjectRuntime = () => {
  const injectWindow = window as InjectWindow
  ensureMockkitApi(injectWindow)
  if (injectWindow[INIT_FLAG]) {
    return
  }

  injectWindow[INIT_FLAG] = true
  document.documentElement.setAttribute(INJECT_ATTR_NAME, 'true')
  window.dispatchEvent(new CustomEvent(INJECT_EVENT_NAME))
}

export const registerInspectorModeSetter = (setter: InspectorModeSetter) => {
  const injectWindow = window as InjectWindow
  ensureMockkitApi(injectWindow)
  const mergedNamespace = injectWindow.__mockkit ?? {}
  injectWindow.__mockkit = {
    ...mergedNamespace,
    setInspectorMode: setter,
  }
}

export const registerCommentRelocateTargetSetter = (setter: CommentRelocateTargetSetter) => {
  const injectWindow = window as InjectWindow
  ensureMockkitApi(injectWindow)
  const mergedNamespace = injectWindow.__mockkit ?? {}
  injectWindow.__mockkit = {
    ...mergedNamespace,
    setCommentRelocateTarget: setter,
  }
}

export const registerCommentPopupOpener = (setter: CommentPopupOpener) => {
  const injectWindow = window as InjectWindow
  ensureMockkitApi(injectWindow)
  const mergedNamespace = injectWindow.__mockkit ?? {}
  injectWindow.__mockkit = {
    ...mergedNamespace,
    openCommentPopup: setter,
  }
}

export const registerCommentsSetter = (setter: CommentsSetter) => {
  const injectWindow = window as InjectWindow
  ensureMockkitApi(injectWindow)
  const mergedNamespace = injectWindow.__mockkit ?? {}
  injectWindow.__mockkit = {
    ...mergedNamespace,
    setComments: setter,
  }
}

export const registerCommentVisibilitySetter = (setter: CommentVisibilitySetter) => {
  const injectWindow = window as InjectWindow
  ensureMockkitApi(injectWindow)
  const mergedNamespace = injectWindow.__mockkit ?? {}
  injectWindow.__mockkit = {
    ...mergedNamespace,
    setCommentVisibility: setter,
  }
}

export const registerCommentVisibilityScopeSetter = (setter: CommentVisibilityScopeSetter) => {
  const injectWindow = window as InjectWindow
  ensureMockkitApi(injectWindow)
  const mergedNamespace = injectWindow.__mockkit ?? {}
  injectWindow.__mockkit = {
    ...mergedNamespace,
    setCommentVisibilityScope: setter,
  }
}

export const registerNoteVisibilitySetter = (setter: NoteVisibilitySetter) => {
  const injectWindow = window as InjectWindow
  ensureMockkitApi(injectWindow)
  const mergedNamespace = injectWindow.__mockkit ?? {}
  injectWindow.__mockkit = {
    ...mergedNamespace,
    setNoteVisibility: setter,
  }
}

export const registerDevNotesGetter = (getter: DevNotesGetter) => {
  const injectWindow = window as InjectWindow
  ensureMockkitApi(injectWindow)
  const mergedNamespace = injectWindow.__mockkit ?? {}
  injectWindow.__mockkit = {
    ...mergedNamespace,
    listDevNotes: getter,
  }
}

export const registerDevNotePopupOpener = (setter: DevNotePopupOpener) => {
  const injectWindow = window as InjectWindow
  ensureMockkitApi(injectWindow)
  const mergedNamespace = injectWindow.__mockkit ?? {}
  injectWindow.__mockkit = {
    ...mergedNamespace,
    openDevNotePopup: setter,
  }
}

export const registerLocaleSetter = (setter: LocaleSetter) => {
  const injectWindow = window as InjectWindow
  ensureMockkitApi(injectWindow)
  const mergedNamespace = injectWindow.__mockkit ?? {}
  injectWindow.__mockkit = {
    ...mergedNamespace,
    setLocale: setter,
  }
}

function ensureMockkitApi(injectWindow: InjectWindow): MockkitApi {
  const existingNamespace = injectWindow.__mockkit ?? {}
  const api: MockkitApi = {
    setInspectorMode:
      existingNamespace.setInspectorMode ??
      (() => {
        // Inspector controller is registered from index.ts.
      }),
    setCommentRelocateTarget:
      existingNamespace.setCommentRelocateTarget ??
      (() => {
        // Inspector relocate target setter is registered from index.ts.
      }),
    openCommentPopup:
      existingNamespace.openCommentPopup ??
      (() => {
        // Comment popup opener is registered from index.ts.
      }),
    setComments:
      existingNamespace.setComments ??
      (() => {
        // Comment controller is registered from index.ts.
      }),
    setCommentVisibility:
      existingNamespace.setCommentVisibility ??
      (() => {
        // Comment controller is registered from index.ts.
      }),
    setCommentVisibilityScope:
      existingNamespace.setCommentVisibilityScope ??
      (() => {
        // Comment visibility scope setter is registered from index.ts.
      }),
    setNoteVisibility:
      existingNamespace.setNoteVisibility ??
      (() => {
        // Note controller is registered from index.ts.
      }),
    listDevNotes:
      existingNamespace.listDevNotes ??
      (() => {
        // Note list getter is registered from index.ts.
        return []
      }),
    openDevNotePopup:
      existingNamespace.openDevNotePopup ??
      (() => {
        // Note popup opener is registered from index.ts.
      }),
    setLocale:
      existingNamespace.setLocale ??
      (() => {
        // Locale setter is registered from index.ts.
      }),
  }

  injectWindow.__mockkit = {
    ...existingNamespace,
    ...api,
  }

  return api
}
