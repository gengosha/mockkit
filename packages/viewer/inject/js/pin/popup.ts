import { html, type TemplateResult } from 'lit-html'
import { t } from '../i18n'
import { renderElement } from '../lib/html-helper'
import { createShadowHost } from '../lib/shadow-dom'
import type { NoteSnapshot, ValidationConstraint, ValidationNoteElement } from './types'

function splitPopupTextLines(text: string): string[] {
  return text.split(/\\n|\n/)
}

function mapInputTypeLabel(type: string): string {
  const normalized = type.trim().toLowerCase()
  const labels: Record<string, string> = {
    number: t('note.inputType.number'),
    text: t('note.inputType.text'),
    email: t('note.inputType.email'),
    password: t('note.inputType.password'),
    search: t('note.inputType.search'),
    tel: t('note.inputType.tel'),
    url: t('note.inputType.url'),
    date: t('note.inputType.date'),
    'datetime-local': t('note.inputType.datetimeLocal'),
    time: t('note.inputType.time'),
    month: t('note.inputType.month'),
    week: t('note.inputType.week'),
    color: t('note.inputType.color'),
    file: t('note.inputType.file'),
    checkbox: t('note.inputType.checkbox'),
    radio: t('note.inputType.radio'),
    range: t('note.inputType.range'),
    hidden: t('note.inputType.hidden'),
  }
  return labels[normalized] ?? (normalized || t('note.inputType.unknown'))
}

function collectValidationConstraints(note: ValidationNoteElement): ValidationConstraint[] {
  const constraints: ValidationConstraint[] = []

  if (note.hasAttribute('required')) {
    constraints.push({ label: t('note.constraint.required'), strongOnly: true })
  }
  if (note.hasAttribute('type')) {
    constraints.push({ label: t('note.constraint.type'), value: mapInputTypeLabel(note.getAttribute('type') ?? '') })
  }
  if (note.hasAttribute('pattern')) {
    constraints.push({ label: t('note.constraint.pattern'), value: note.getAttribute('pattern') ?? '' })
  }
  if (note.hasAttribute('minlength')) {
    constraints.push({ label: t('note.constraint.minLength'), value: note.getAttribute('minlength') ?? '' })
  }
  if (note.hasAttribute('maxlength')) {
    constraints.push({ label: t('note.constraint.maxLength'), value: note.getAttribute('maxlength') ?? '' })
  }
  if (note.hasAttribute('min')) {
    constraints.push({ label: t('note.constraint.minValue'), value: note.getAttribute('min') ?? '' })
  }
  if (note.hasAttribute('max')) {
    constraints.push({ label: t('note.constraint.maxValue'), value: note.getAttribute('max') ?? '' })
  }
  if (note.hasAttribute('step')) {
    constraints.push({ label: t('note.constraint.step'), value: note.getAttribute('step') ?? '' })
  }

  return constraints
}

function isValidationNoteElement(note: Element): note is ValidationNoteElement {
  return note instanceof HTMLInputElement || note instanceof HTMLSelectElement || note instanceof HTMLTextAreaElement
}

function buildMkNotePopupTemplate(contentNodes: Node[]): TemplateResult {
  return html`
    <div class="mk-note-pin-popup" data-mockkit-inspector-ui="true">
      <div class="mk-note-pin-popup__meta">
        <span class="mk-note-pin-popup__meta-text">${t('note.meta.developer')}</span>
      </div>
      <div class="mk-note-pin-popup__body">${contentNodes}</div>
    </div>
  `
}

function buildValidationNotePopupTemplate(
  fieldName: string | null,
  constraints: ValidationConstraint[],
  validationText: string,
): TemplateResult {
  const lines = splitPopupTextLines(validationText)
  return html`
    <div class="mk-note-pin-popup" data-mockkit-inspector-ui="true">
      <div class="mk-note-pin-popup__meta">
        <span class="mk-note-pin-popup__meta-text">${t('note.meta.validationRules')}</span>
      </div>
      <div class="mk-note-pin-popup__body">
        ${fieldName ? html`<p class="mk-note-pin-popup__name">${fieldName}</p>` : null}
        ${constraints.length > 0
          ? html`
              <ul>
                ${constraints.map(constraint => {
                  if (constraint.strongOnly) {
                    return html`<li><b>${constraint.label}</b></li>`
                  }
                  return html`<li><b>${constraint.label}:</b> ${constraint.value ?? ''}</li>`
                })}
              </ul>
            `
          : null}
        ${validationText
          ? html`<p>${lines.map((line, index) => html`${line}${index < lines.length - 1 ? html`<br />` : null}`)}</p>`
          : null}
      </div>
    </div>
  `
}

function buildDataNotePopupTemplate(noteText: string): TemplateResult {
  const lines = splitPopupTextLines(noteText)
  return html`
    <div class="mk-note-pin-popup" data-mockkit-inspector-ui="true">
      <div class="mk-note-pin-popup__meta">
        <span class="mk-note-pin-popup__meta-text">${t('note.meta.developer')}</span>
      </div>
      <div class="mk-note-pin-popup__body">
        ${noteText
          ? html`<p>${lines.map((line, index) => html`${line}${index < lines.length - 1 ? html`<br />` : null}`)}</p>`
          : null}
      </div>
    </div>
  `
}

function createMkNotePopupFallbackElement(contentNodes: Node[]): HTMLDivElement {
  const popup = document.createElement('div')
  popup.className = 'mk-note-pin-popup'
  popup.setAttribute('data-mockkit-inspector-ui', 'true')

  const meta = document.createElement('div')
  meta.className = 'mk-note-pin-popup__meta'
  const metaText = document.createElement('span')
  metaText.className = 'mk-note-pin-popup__meta-text'
  metaText.textContent = t('note.meta.developer')
  meta.appendChild(metaText)
  popup.appendChild(meta)

  const body = document.createElement('div')
  body.className = 'mk-note-pin-popup__body'
  contentNodes.forEach(node => {
    body.appendChild(node)
  })
  popup.appendChild(body)

  return popup
}

function createValidationNotePopupFallbackElement(
  fieldName: string | null,
  constraints: ValidationConstraint[],
  validationText: string,
): HTMLDivElement {
  const popup = document.createElement('div')
  popup.className = 'mk-note-pin-popup'
  popup.setAttribute('data-mockkit-inspector-ui', 'true')

  const meta = document.createElement('div')
  meta.className = 'mk-note-pin-popup__meta'
  const metaText = document.createElement('span')
  metaText.className = 'mk-note-pin-popup__meta-text'
  metaText.textContent = t('note.meta.validationRules')
  meta.appendChild(metaText)
  popup.appendChild(meta)

  const body = document.createElement('div')
  body.className = 'mk-note-pin-popup__body'

  if (fieldName) {
    const name = document.createElement('p')
    name.className = 'mk-note-pin-popup__name'
    name.textContent = fieldName
    body.appendChild(name)
  }

  if (constraints.length > 0) {
    const list = document.createElement('ul')
    constraints.forEach(constraint => {
      const item = document.createElement('li')
      if (constraint.strongOnly) {
        const strong = document.createElement('b')
        strong.textContent = constraint.label
        item.appendChild(strong)
      } else {
        const strong = document.createElement('b')
        strong.textContent = `${constraint.label}:`
        item.appendChild(strong)
        item.append(` ${constraint.value ?? ''}`)
      }
      list.appendChild(item)
    })
    body.appendChild(list)
  }

  if (validationText) {
    const paragraph = document.createElement('p')
    splitPopupTextLines(validationText).forEach((line, index, lines) => {
      paragraph.appendChild(document.createTextNode(line))
      if (index < lines.length - 1) {
        paragraph.appendChild(document.createElement('br'))
      }
    })
    body.appendChild(paragraph)
  }

  popup.appendChild(body)
  return popup
}

function createDataNotePopupFallbackElement(noteText: string): HTMLDivElement {
  const popup = document.createElement('div')
  popup.className = 'mk-note-pin-popup'
  popup.setAttribute('data-mockkit-inspector-ui', 'true')

  const meta = document.createElement('div')
  meta.className = 'mk-note-pin-popup__meta'
  const metaText = document.createElement('span')
  metaText.className = 'mk-note-pin-popup__meta-text'
  metaText.textContent = t('note.meta.developer')
  meta.appendChild(metaText)
  popup.appendChild(meta)

  const body = document.createElement('div')
  body.className = 'mk-note-pin-popup__body'
  if (noteText) {
    const paragraph = document.createElement('p')
    splitPopupTextLines(noteText).forEach((line, index, lines) => {
      paragraph.appendChild(document.createTextNode(line))
      if (index < lines.length - 1) {
        paragraph.appendChild(document.createElement('br'))
      }
    })
    body.appendChild(paragraph)
  }
  popup.appendChild(body)

  return popup
}

export function createPopupElement(snapshot: NoteSnapshot): HTMLDivElement | null {
  const toShadowHost = (popupContent: HTMLDivElement): HTMLDivElement => {
    const host = createShadowHost(popupContent)
    host.setAttribute('data-mockkit-inspector-ui', 'true')
    host.setAttribute('data-mockkit-popup-kind', 'note')
    return host
  }

  if (snapshot.kind === 'mk-note') {
    const contentNodes = Array.from(snapshot.note.childNodes).map(node => node.cloneNode(true))
    try {
      const popup = renderElement<HTMLDivElement>(buildMkNotePopupTemplate(contentNodes))
      return popup ? toShadowHost(popup) : toShadowHost(createMkNotePopupFallbackElement(contentNodes))
    } catch {
      return toShadowHost(createMkNotePopupFallbackElement(contentNodes))
    }
  }

  if (snapshot.kind === 'data-note') {
    try {
      const popup = renderElement<HTMLDivElement>(buildDataNotePopupTemplate(snapshot.content))
      return popup ? toShadowHost(popup) : toShadowHost(createDataNotePopupFallbackElement(snapshot.content))
    } catch {
      return toShadowHost(createDataNotePopupFallbackElement(snapshot.content))
    }
  }

  if (!isValidationNoteElement(snapshot.note)) {
    return null
  }
  const constraints = collectValidationConstraints(snapshot.note)
  const validationText = snapshot.note.getAttribute('data-mk-rules') ?? ''

  try {
    const popup = renderElement<HTMLDivElement>(
      buildValidationNotePopupTemplate(snapshot.note.getAttribute('name'), constraints, validationText),
    )
    if (popup) {
      return toShadowHost(popup)
    }
    return toShadowHost(
      createValidationNotePopupFallbackElement(snapshot.note.getAttribute('name'), constraints, validationText),
    )
  } catch {
    return toShadowHost(
      createValidationNotePopupFallbackElement(snapshot.note.getAttribute('name'), constraints, validationText),
    )
  }
}
