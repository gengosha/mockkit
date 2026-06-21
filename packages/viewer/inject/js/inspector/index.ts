import { getCssSelector } from 'css-selector-generator'
import { html, type TemplateResult } from 'lit-html'
import { onLocaleChange, t } from '../i18n'
import { renderElement } from '../lib/html-helper'

const HOVER_ATTR_NAME = 'data-mockkit-inspector-hover'
const UI_ATTR_NAME = 'data-mockkit-inspector-ui'
const POPUP_CLASS_NAME = 'mk-inspector-popup'
const POPUP_MARGIN_PX = 8

type InspectorController = {
  setInspectorMode: (enabled: boolean) => void
  setCommentRelocateTarget: (commentId: string | null) => void
}

type PopupElements = {
  root: HTMLDivElement
  textarea: HTMLTextAreaElement
  selector: string
  target: Element
}

let isInspectorMode = false
let relocatingCommentId: string | null = null
let hoveredElement: Element | null = null
let popupElements: PopupElements | null = null

export function createInspectorController(): InspectorController {
  onLocaleChange(() => {
    rerenderPopupTexts()
  })
  return {
    setInspectorMode,
    setCommentRelocateTarget,
  }
}

function setCommentRelocateTarget(commentId: string | null): void {
  relocatingCommentId = commentId
  removePopup()
  if (commentId) {
    setInspectorMode(true)
    return
  }
  clearHover()
}

function setInspectorMode(enabled: boolean): void {
  if (isInspectorMode === enabled) {
    return
  }

  isInspectorMode = enabled

  if (enabled) {
    document.addEventListener('mousemove', handleMouseMove, true)
    document.addEventListener('click', handleClick, true)
    document.addEventListener('keydown', handleKeyDown, true)
    return
  }

  document.removeEventListener('mousemove', handleMouseMove, true)
  document.removeEventListener('click', handleClick, true)
  document.removeEventListener('keydown', handleKeyDown, true)
  clearHover()
  removePopup()
}

function handleMouseMove(event: MouseEvent): void {
  if (popupElements) {
    return
  }

  const nextElement = getInspectableElement(event.target)
  if (nextElement === hoveredElement) {
    return
  }

  clearHover()

  if (!nextElement) {
    return
  }

  hoveredElement = nextElement
  hoveredElement.setAttribute(HOVER_ATTR_NAME, 'true')
}

function handleClick(event: MouseEvent): void {
  if (relocatingCommentId) {
    const target = getInspectableElement(event.target)
    if (!target) {
      return
    }
    event.preventDefault()
    event.stopPropagation()
    event.stopImmediatePropagation()

    const selector = buildAbsoluteSelector(target)
    window.parent.postMessage(
      {
        type: 'mockkit:comment:relocate:select',
        id: relocatingCommentId,
        selector,
      },
      '*',
    )
    relocatingCommentId = null
    setInspectorMode(false)
    return
  }

  if (popupElements) {
    if (popupElements.root.contains(resolveEventElement(event.target))) {
      return
    }

    event.preventDefault()
    event.stopPropagation()
    event.stopImmediatePropagation()
    removePopup()
    return
  }

  const target = getInspectableElement(event.target)
  if (!target) {
    return
  }

  event.preventDefault()
  event.stopPropagation()
  event.stopImmediatePropagation()

  const selector = buildAbsoluteSelector(target)
  // Keep the selected selector visible in console for debugging and handling.
  console.log('[mockkit:inspector] selected selector:', selector)
  showPopup(target, selector)
}

function handleKeyDown(event: KeyboardEvent): void {
  if (event.key !== 'Escape' || !popupElements || event.isComposing) {
    return
  }

  event.preventDefault()
  event.stopPropagation()
  event.stopImmediatePropagation()
  removePopup()
}

function getInspectableElement(target: EventTarget | null): Element | null {
  const targetElement = resolveEventElement(target)
  if (!targetElement) {
    return null
  }

  if (targetElement.closest(`[${UI_ATTR_NAME}="true"]`)) {
    return null
  }

  if (targetElement.closest('[data-mockkit-pin="true"]')) {
    return null
  }

  return targetElement
}

function showPopup(target: Element, selector: string): void {
  clearHover()
  removePopup()

  const root = renderElement<HTMLDivElement>(buildInspectorPopupTemplate(selector))
  if (!root) {
    return
  }
  const textarea = root.querySelector('.mk-inspector-popup__textarea')
  const submitButton = root.querySelector('.mk-inspector-popup__submit')
  if (!(textarea instanceof HTMLTextAreaElement) || !(submitButton instanceof HTMLButtonElement)) {
    return
  }
  textarea.addEventListener('keydown', event => {
    if (event.key !== 'Enter' || event.isComposing || event.shiftKey) {
      return
    }

    event.preventDefault()
    submitButton.click()
  })
  submitButton.addEventListener('click', () => {
    window.parent.postMessage(
      {
        type: 'mockkit:comment:create',
        selector,
        comment: textarea.value,
      },
      '*',
    )
    removePopup()
  })

  root.addEventListener('click', stopEvent)
  root.addEventListener('mousedown', stopEvent)

  document.body.appendChild(root)
  positionPopup(root, target)
  textarea.focus()
  popupElements = { root, textarea, selector, target }
}

function positionPopup(popup: HTMLDivElement, target: Element): void {
  const targetRect = target.getBoundingClientRect()
  const popupRect = popup.getBoundingClientRect()

  const minTop = window.scrollY + POPUP_MARGIN_PX
  const maxTop = window.scrollY + window.innerHeight - popupRect.height - POPUP_MARGIN_PX
  const minLeft = window.scrollX + POPUP_MARGIN_PX
  const maxLeft = window.scrollX + window.innerWidth - popupRect.width - POPUP_MARGIN_PX

  const preferredTop = window.scrollY + targetRect.bottom + POPUP_MARGIN_PX
  const preferredLeft = window.scrollX + targetRect.left

  const top = clamp(preferredTop, minTop, Math.max(minTop, maxTop))
  const left = clamp(preferredLeft, minLeft, Math.max(minLeft, maxLeft))

  popup.style.top = `${top}px`
  popup.style.left = `${left}px`
}

function removePopup(): void {
  if (!popupElements) {
    return
  }

  popupElements.root.remove()
  popupElements = null
}

function rerenderPopupTexts(): void {
  if (!popupElements) {
    return
  }

  const { selector, target } = popupElements
  removePopup()
  showPopup(target, selector)
}

function clearHover(): void {
  if (!hoveredElement) {
    return
  }

  hoveredElement.removeAttribute(HOVER_ATTR_NAME)
  hoveredElement = null
}

function buildAbsoluteSelector(element: Element): string {
  const segments: string[] = []
  let currentElement: Element | null = element

  while (currentElement) {
    if (currentElement === document.documentElement) {
      segments.unshift('html')
      break
    }

    const parentElement: HTMLElement | null = currentElement.parentElement
    if (!parentElement) {
      segments.unshift(buildFallbackSegment(currentElement))
      break
    }

    segments.unshift(buildSelectorSegment(currentElement, parentElement))
    currentElement = parentElement
  }

  return segments.join(' > ')
}

function buildSelectorSegment(element: Element, parentElement: Element): string {
  try {
    const scopedSelector = getCssSelector(element, {
      root: parentElement,
      useScope: true,
      includeTag: true,
      selectors: ['id', 'class', 'tag', 'attribute', 'nthchild', 'nthoftype'],
    })

    const normalizedSelector = sanitizeSelectorSegment(scopedSelector.replace(/^:scope\s*>\s*/, '').trim())
    if (normalizedSelector.length > 0) {
      return ensureDisambiguatedSegment(element, parentElement, normalizedSelector)
    }
  } catch {
    // Fallback below keeps selector generation robust.
  }

  return buildFallbackSegment(element)
}

/**
 * Remove data attributes from selector segment to avoid accidental selector pollution.
 */
function sanitizeSelectorSegment(selectorSegment: string): string {
  return selectorSegment
    .replace(/\[data-mockkit-[^\]=~^$*|\s]+(?:\s*[*^$|~]?=\s*(?:"[^"]*"|'[^']*'|[^\]]+))?\]/g, '')
    .trim()
}

function ensureDisambiguatedSegment(element: Element, parentElement: Element, selectorSegment: string): string {
  if (hasStructuralPseudoClass(selectorSegment)) {
    return selectorSegment
  }

  try {
    const siblingMatches = parentElement.querySelectorAll(`:scope > ${selectorSegment}`)
    if (siblingMatches.length <= 1) {
      return selectorSegment
    }
  } catch {
    return selectorSegment
  }

  const childIndex = Array.from(parentElement.children).indexOf(element) + 1
  if (childIndex <= 0) {
    return selectorSegment
  }

  return `${selectorSegment}:nth-child(${childIndex})`
}

function hasStructuralPseudoClass(selectorSegment: string): boolean {
  return /:(nth-child|nth-of-type)\(/.test(selectorSegment)
}

function buildFallbackSegment(element: Element): string {
  if (element.id) {
    return `#${escapeSelectorPart(element.id)}`
  }

  const parent = element.parentElement
  if (!parent) {
    return element.tagName.toLowerCase()
  }

  const childIndex = Array.from(parent.children).indexOf(element) + 1
  return `${element.tagName.toLowerCase()}:nth-child(${childIndex})`
}

function escapeSelectorPart(value: string): string {
  if (typeof CSS !== 'undefined' && typeof CSS.escape === 'function') {
    return CSS.escape(value)
  }
  return value.replace(/[^a-zA-Z0-9_-]/g, '\\$&')
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max)
}

function stopEvent(event: Event): void {
  event.stopPropagation()
}

function resolveEventElement(target: EventTarget | null): Element | null {
  if (target instanceof Element) {
    return target
  }

  if (target instanceof Node) {
    return target.parentElement
  }

  return null
}

function buildInspectorPopupTemplate(selector: string): TemplateResult {
  return html`
    <div class=${POPUP_CLASS_NAME} data-mockkit-inspector-ui="true">
      <p class="mk-inspector-popup__selector">${selector}</p>
      <textarea
        class="mk-inspector-popup__textarea mk-ui-textarea"
        placeholder=${t('inspector.commentPlaceholder')}
        rows="4"
      ></textarea>
      <button class="mk-inspector-popup__submit mk-ui-button" type="button">${t('common.send')}</button>
    </div>
  `
}
