import { isCheckableInput } from '../lib/html-helper'
import { parsePinPosition } from './coords'
import type { NoteSnapshot, NoteSnapshotKind, ValidationNoteElement } from './types'

function roundRectValue(value: number): number {
  return Math.round(value * 100) / 100
}

function getNoteSnapshotContent(kind: NoteSnapshotKind, note: Element): string {
  if (kind === 'mk-note') {
    return note.textContent?.trim() ?? ''
  }
  if (kind === 'data-note') {
    return note.getAttribute('data-mk-note') ?? ''
  }
  if (kind === 'validation-note') {
    return note.getAttribute('data-mk-rules') ?? ''
  }
  return ''
}

/**
 * Checks whether the pin anchor should be treated as visible for snapshot rendering.
 * Uses a per-collection cache to avoid repeated ancestor style checks.
 *
 * @param anchor Element used as the pin anchor.
 * @param visibilityCache Cache of visibility results keyed by checked elements.
 * @returns True when the anchor is connected, not inside a closed dialog, not hidden by
 *          display/visibility on itself or ancestors, and has a non-zero bounding box.
 */
function isSnapshotAnchorVisible(anchor: HTMLElement, visibilityCache: Map<HTMLElement, boolean>): boolean {
  if (!anchor.isConnected) {
    return false
  }
  if (anchor.closest('dialog:not([open])')) {
    return false
  }

  const cachedVisible = visibilityCache.get(anchor)
  if (cachedVisible !== undefined) {
    return cachedVisible
  }

  const checkedElements: HTMLElement[] = []
  let current: HTMLElement | null = anchor
  while (current) {
    const cachedCurrentVisible = visibilityCache.get(current)
    if (cachedCurrentVisible !== undefined) {
      checkedElements.forEach(element => {
        visibilityCache.set(element, cachedCurrentVisible)
      })
      return cachedCurrentVisible
    }

    checkedElements.push(current)
    const computedStyle = window.getComputedStyle(current)
    if (computedStyle.display === 'none') {
      checkedElements.forEach(element => {
        visibilityCache.set(element, false)
      })
      return false
    }
    if (computedStyle.visibility === 'hidden' || computedStyle.visibility === 'collapse') {
      checkedElements.forEach(element => {
        visibilityCache.set(element, false)
      })
      return false
    }
    // We combine computedStyle + optional checkVisibility to cover both explicit
    // content-visibility:hidden and UA-managed skipping via content-visibility:auto.
    if (computedStyle.contentVisibility === 'hidden') {
      checkedElements.forEach(element => {
        visibilityCache.set(element, false)
      })
      return false
    }
    const checkVisibilityFn: ((options?: { contentVisibilityAuto?: boolean }) => boolean) | undefined = (
      current as Element & {
        checkVisibility?: (options?: { contentVisibilityAuto?: boolean }) => boolean
      }
    ).checkVisibility
    if (typeof checkVisibilityFn === 'function' && !checkVisibilityFn.call(current, { contentVisibilityAuto: true })) {
      checkedElements.forEach(element => {
        visibilityCache.set(element, false)
      })
      return false
    }

    current = current.parentElement
  }

  const rect = anchor.getBoundingClientRect()
  const isVisible = rect.width > 0 && rect.height > 0
  checkedElements.forEach(element => {
    visibilityCache.set(element, isVisible)
  })
  return isVisible
}

function createNoteSnapshot(kind: NoteSnapshotKind, note: Element, parent: HTMLElement): NoteSnapshot {
  const rect = parent.getBoundingClientRect()
  const position = parsePinPosition(note)
  return {
    kind,
    note,
    parent,
    rectTop: roundRectValue(rect.top + window.scrollY),
    rectLeft: roundRectValue(rect.left + window.scrollX),
    rectWidth: roundRectValue(rect.width),
    rectHeight: roundRectValue(rect.height),
    vertical: position.vertical,
    horizontal: position.horizontal,
    depth: position.depth,
    content: getNoteSnapshotContent(kind, note),
  }
}

function collectValidationNoteSnapshots(visibilityCache: Map<HTMLElement, boolean>): NoteSnapshot[] {
  const notes = Array.from(
    document.querySelectorAll<ValidationNoteElement>(
      'input[data-mk-rules], select[data-mk-rules], textarea[data-mk-rules]',
    ),
  )
  if (notes.length === 0) {
    return []
  }

  const lastCheckableByName = new Map<string, ValidationNoteElement>()
  notes.forEach(note => {
    if (!isSnapshotAnchorVisible(note, visibilityCache)) {
      return
    }
    if (!isCheckableInput(note)) {
      return
    }
    const name = note.name.trim()
    if (!name) {
      return
    }
    lastCheckableByName.set(name, note)
  })

  return notes.flatMap(note => {
    if (!isSnapshotAnchorVisible(note, visibilityCache)) {
      return []
    }
    if (isCheckableInput(note)) {
      const name = note.name.trim()
      if (name && lastCheckableByName.get(name) !== note) {
        return []
      }
    }
    return [createNoteSnapshot('validation-note', note, note)]
  })
}

export function collectNoteSnapshots(): NoteSnapshot[] {
  const visibilityCache = new Map<HTMLElement, boolean>()

  const mkNoteSnapshots = Array.from(document.querySelectorAll('mk-note')).flatMap(note => {
    const parent = note.parentElement
    if (!parent || !isSnapshotAnchorVisible(parent, visibilityCache)) {
      return []
    }
    return [createNoteSnapshot('mk-note', note, parent)]
  })

  const dataNoteSnapshots = Array.from(document.querySelectorAll<HTMLElement>('[data-mk-note]')).flatMap(note => {
    if (!isSnapshotAnchorVisible(note, visibilityCache)) {
      return []
    }
    return [createNoteSnapshot('data-note', note, note)]
  })

  const validationNoteSnapshots = collectValidationNoteSnapshots(visibilityCache)
  return [...mkNoteSnapshots, ...dataNoteSnapshots, ...validationNoteSnapshots]
}

export function areNoteSnapshotsEqual(left: NoteSnapshot[], right: NoteSnapshot[]): boolean {
  if (left.length !== right.length) {
    return false
  }

  return left.every((leftSnapshot, index) => {
    const rightSnapshot = right[index]
    if (!rightSnapshot) {
      return false
    }

    return (
      leftSnapshot.kind === rightSnapshot.kind &&
      leftSnapshot.note === rightSnapshot.note &&
      leftSnapshot.parent === rightSnapshot.parent &&
      leftSnapshot.rectTop === rightSnapshot.rectTop &&
      leftSnapshot.rectLeft === rightSnapshot.rectLeft &&
      leftSnapshot.rectWidth === rightSnapshot.rectWidth &&
      leftSnapshot.rectHeight === rightSnapshot.rectHeight &&
      leftSnapshot.vertical === rightSnapshot.vertical &&
      leftSnapshot.horizontal === rightSnapshot.horizontal &&
      leftSnapshot.depth === rightSnapshot.depth &&
      leftSnapshot.content === rightSnapshot.content
    )
  })
}
