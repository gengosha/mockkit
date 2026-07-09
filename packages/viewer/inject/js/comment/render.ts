import type { CommentPinPayload } from '../../../src/types/comment-pin-payload'
import { renderElement } from '../lib/html-helper'
import { createShadowHost } from '../lib/shadow-dom'
import type { SharedPinRenderItem } from '../renderer/pin'
import { resolveAnchorBySelector } from './anchor'
import { mountCommentPopupInteractions } from './popup-interactions'
import { trimSummaryContent } from './template-utils'
import { buildCommentPinTemplate, buildCommentPopupTemplate, createCommentPin } from './templates'
import type { ResolvedComment } from './types'

/**
 * Returns whether an anchor should be treated as visible for comment pin rendering.
 * It excludes detached nodes, elements inside closed dialogs, elements hidden by
 * display/visibility on themselves or ancestors, and zero-sized anchors.
 * Visibility results are memoized within a render pass for performance.
 *
 * @param anchor - Candidate anchor element resolved from a comment selector.
 * @param visibilityCache - Per-pass memoization map for visibility checks.
 * @returns True when the anchor is considered visible and eligible for pin rendering.
 */
function isVisibleAnchor(anchor: Element, visibilityCache: Map<Element, boolean>): boolean {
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

  const checkedElements: Element[] = []
  let current: Element | null = anchor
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

  const anchorRect = anchor.getBoundingClientRect()
  const isVisible = anchorRect.width > 0 && anchorRect.height > 0
  checkedElements.forEach(element => {
    visibilityCache.set(element, isVisible)
  })
  return isVisible
}

export function resolveComments(sourceComments: CommentPinPayload[]): ResolvedComment[] {
  const resolved: ResolvedComment[] = []
  const visibilityCache = new Map<Element, boolean>()
  sourceComments.forEach(comment => {
    const matched = resolveAnchorBySelector(comment.selector)
    if (!matched) {
      return
    }
    if (!isVisibleAnchor(matched.anchor, visibilityCache)) {
      return
    }

    resolved.push({
      comment,
      anchor: matched.anchor,
      isSelectorFallback: matched.isSelectorFallback,
    })
  })
  return resolved
}

export function createRenderItem({ comment, anchor, isSelectorFallback }: ResolvedComment): SharedPinRenderItem {
  const anchorRect = anchor.getBoundingClientRect()
  return {
    id: `comment-${comment.id}`,
    anchorRect: new DOMRect(
      anchorRect.left + window.scrollX,
      anchorRect.top + window.scrollY,
      anchorRect.width,
      anchorRect.height,
    ),
    getMountRoot: () => {
      const dialog = anchor.closest('dialog[open]')
      return dialog instanceof HTMLElement ? dialog : document.body
    },
    position: {
      vertical: 'top',
      horizontal: 'right',
      depth: 'boundary',
    },
    renderPin: () => {
      const pinContent = renderElement<HTMLDivElement>(buildCommentPinTemplate(comment))
      const pin = pinContent ?? createCommentPin(comment, isSelectorFallback)
      if (comment.isPastVersion) {
        pin.setAttribute('data-mockkit-comment-past-version', 'true')
      }
      if (comment.isResolved) {
        pin.setAttribute('data-mockkit-comment-resolved', 'true')
      }
      if (isSelectorFallback) {
        pin.setAttribute('data-mockkit-selector-fallback', 'true')
      }
      const host = createShadowHost(pin)
      host.setAttribute('data-mockkit-comment-pin', 'true')
      host.setAttribute('data-mockkit-inspector-ui', 'true')
      host.setAttribute('role', 'button')
      host.setAttribute('tabindex', '0')
      host.setAttribute('data-comment-id', comment.id)
      return host
    },
    createDetailPopup: () => {
      const popupContent = renderElement<HTMLDivElement>(buildCommentPopupTemplate(comment, isSelectorFallback))
      if (!popupContent) {
        return null
      }
      const host = createShadowHost(popupContent)
      host.setAttribute('data-mockkit-inspector-ui', 'true')
      host.setAttribute('data-mockkit-popup-kind', 'comment')
      return host
    },
    mountDetailPopup: popup => {
      mountCommentPopupInteractions(popup, comment)
    },
    summary: {
      kind: 'comment',
      label: `${comment.name}: ${trimSummaryContent(comment.content)}`,
      color: comment.color,
    },
  }
}
