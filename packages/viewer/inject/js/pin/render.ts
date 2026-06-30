import { html, type TemplateResult } from 'lit-html'
import type { DevNotePinPayload } from '../../../src/types/dev-note-pin-payload'
import { t } from '../i18n'
import { renderElement } from '../lib/html-helper'
import { createShadowHost } from '../lib/shadow-dom'
import type { SharedPinRenderItem } from '../renderer/pin'
import { createPopupElement } from './popup'
import type { NoteSnapshot } from './types'

function buildMkNotePinTemplate(): TemplateResult {
  return html`
    <div class="mk-note-pin">
      <span class="mk-note-pin__label">
        <i class="bi bi-journal-text text-lg leading-none" aria-hidden="true"></i>
      </span>
    </div>
  `
}

function createMkNotePinFallbackElement(): HTMLDivElement {
  const pin = document.createElement('div')
  pin.className = 'mk-note-pin'

  const label = document.createElement('span')
  label.className = 'mk-note-pin__label'
  const icon = document.createElement('i')
  icon.className = 'bi bi-journal-text text-lg leading-none'
  icon.setAttribute('aria-hidden', 'true')
  label.appendChild(icon)
  pin.appendChild(label)
  return pin
}

export function buildNotePinId(snapshot: NoteSnapshot, index: number): string {
  return `note-${index}-${snapshot.kind}-${snapshot.rectTop}-${snapshot.rectLeft}`
}

export function buildSummaryLabel(snapshot: NoteSnapshot): string {
  if (snapshot.kind === 'validation-note') {
    const fieldName = snapshot.note.getAttribute('name')
    return fieldName ? t('note.summary.validationWithField', { field: fieldName }) : t('note.summary.validation')
  }

  if (snapshot.kind === 'data-note') {
    const normalized = snapshot.content.trim()
    if (!normalized) {
      return t('note.summary.data')
    }
    return normalized.length > 32 ? `${normalized.slice(0, 32)}...` : normalized
  }

  return t('note.summary.developer')
}

export function buildDevNotePinPayloads(snapshots: NoteSnapshot[]): DevNotePinPayload[] {
  return snapshots.map((snapshot, index) => ({
    id: buildNotePinId(snapshot, index),
    kind: snapshot.kind,
    label: buildSummaryLabel(snapshot),
    content: snapshot.content,
  }))
}

export function buildRenderItems(snapshots: NoteSnapshot[]): SharedPinRenderItem[] {
  return snapshots.map((snapshot, index) => {
    const pinId = buildNotePinId(snapshot, index)
    return {
      id: pinId,
      anchorRect: new DOMRect(snapshot.rectLeft, snapshot.rectTop, snapshot.rectWidth, snapshot.rectHeight),
      getMountRoot: () => {
        const dialog = snapshot.parent.closest('dialog[open]')
        return dialog instanceof HTMLElement ? dialog : document.body
      },
      position: {
        vertical: snapshot.vertical,
        horizontal: snapshot.horizontal,
        depth: snapshot.depth,
      },
      renderPin: () => {
        const toShadowHost = (pinContent: HTMLDivElement): HTMLDivElement => {
          const host = createShadowHost(pinContent)
          host.setAttribute('data-mockkit-pin', 'true')
          host.setAttribute('data-mockkit-inspector-ui', 'true')
          host.setAttribute('role', 'button')
          host.setAttribute('tabindex', '0')
          host.setAttribute('data-note-id', pinId)
          return host
        }

        try {
          const pin = renderElement<HTMLDivElement>(buildMkNotePinTemplate())
          if (pin) {
            return toShadowHost(pin)
          }
          const fallbackPin = createMkNotePinFallbackElement()
          return toShadowHost(fallbackPin)
        } catch {
          const fallbackPin = createMkNotePinFallbackElement()
          return toShadowHost(fallbackPin)
        }
      },
      createDetailPopup: () => createPopupElement(snapshot),
      summary: {
        kind: 'note',
        label: buildSummaryLabel(snapshot),
      },
    }
  })
}
