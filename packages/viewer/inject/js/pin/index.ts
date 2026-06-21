import { onLocaleChange } from '../i18n'
import { createSharedPinLayer } from '../renderer/pin'
import { focusNotePin } from './focus'
import { buildDevNotePinPayloads, buildRenderItems } from './render'
import { buildRenderKey } from './render-key'
import { areNoteSnapshotsEqual, collectNoteSnapshots } from './snapshots'
import type { NoteController, NoteSnapshot } from './types'

let scheduledRenderFrameId: number | null = null
let hasPositionObservers = false
let noteParentResizeObserver: ResizeObserver | null = null
let observedNoteParents: HTMLElement[] = []
let notePollTimerId: number | null = null
let lastRenderedNoteSnapshots: NoteSnapshot[] = []

const NOTE_POLL_INTERVAL_MS = 50
const PIN_INSTANCE_ID = `pin-${Math.random().toString(36).slice(2, 8)}`

let visible = true
const noteLayer = createSharedPinLayer('note')

export function createNoteController(): NoteController {
  ensureMkNotePinInitialization()
  onLocaleChange(() => {
    scheduleSetMkNotePins()
  })
  return {
    setNoteVisibility(nextVisible) {
      visible = nextVisible
      scheduleSetMkNotePins()
    },
    listDevNotes() {
      return buildDevNotePinPayloads(lastRenderedNoteSnapshots).slice().reverse()
    },
    openDevNotePopup(noteId) {
      focusNotePin(noteId, scheduleSetMkNotePins, 4)
    },
  }
}

function ensureMkNotePinInitialization(): void {
  const injectWindow = window as Window & {
    __mockkitActivePinInstanceId__?: string
  }

  if (injectWindow.__mockkitActivePinInstanceId__ && injectWindow.__mockkitActivePinInstanceId__ !== PIN_INSTANCE_ID) {
    return
  }

  injectWindow.__mockkitActivePinInstanceId__ = PIN_INSTANCE_ID
  setMkNotePins()
  initPinPositionObservers()
  startMkNotePolling()
}

function scheduleSetMkNotePins(): void {
  if (scheduledRenderFrameId !== null) {
    return
  }

  scheduledRenderFrameId = window.requestAnimationFrame(() => {
    scheduledRenderFrameId = null
    setMkNotePins()
  })
}

function setMkNotePins(): void {
  const noteSnapshots = collectNoteSnapshots()
  const items = visible ? buildRenderItems(noteSnapshots) : []
  noteLayer.update({
    visible,
    renderKey: buildRenderKey(visible, noteSnapshots),
    items,
  })

  observeNoteParents(visible ? noteSnapshots : [])
  lastRenderedNoteSnapshots = noteSnapshots
}

function initPinPositionObservers(): void {
  if (hasPositionObservers) {
    return
  }

  hasPositionObservers = true
  window.addEventListener('resize', scheduleSetMkNotePins, { passive: true })
  window.addEventListener('popstate', scheduleSetMkNotePins)
}

function observeNoteParents(noteSnapshots: NoteSnapshot[]): void {
  if (typeof ResizeObserver === 'undefined') {
    return
  }

  const nextParents = noteSnapshots.map(snapshot => snapshot.parent)
  const hasSameParents =
    nextParents.length === observedNoteParents.length &&
    nextParents.every((parent, index) => parent === observedNoteParents[index])

  if (hasSameParents) {
    return
  }

  if (!noteParentResizeObserver) {
    noteParentResizeObserver = new ResizeObserver(() => {
      scheduleSetMkNotePins()
    })
  }

  noteParentResizeObserver.disconnect()
  nextParents.forEach(parent => {
    noteParentResizeObserver?.observe(parent)
  })
  observedNoteParents = nextParents
}

function startMkNotePolling(): void {
  if (notePollTimerId !== null) {
    return
  }

  notePollTimerId = window.setInterval(() => {
    pollMkNoteSnapshots()
  }, NOTE_POLL_INTERVAL_MS)
}

function pollMkNoteSnapshots(): void {
  const nextSnapshots = collectNoteSnapshots()
  const isChangedFromRendered = !areNoteSnapshotsEqual(nextSnapshots, lastRenderedNoteSnapshots)

  if (!isChangedFromRendered) {
    return
  }

  scheduleSetMkNotePins()
}
