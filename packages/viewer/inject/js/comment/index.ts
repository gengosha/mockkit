import type { CommentPinPayload } from '../../../src/types/comment-pin-payload'
import { onLocaleChange } from '../i18n'
import { createSharedPinLayer } from '../renderer/pin'
import { focusCommentPin } from './focus'
import { postRefreshRequest } from './message-bus'
import { createRenderItem, resolveComments } from './render'
import { buildRenderKey } from './render-key'
import type { CommentController, CommentVisibilityScope } from './types'
import { applyCommentVisibilityScope } from './visibility'

const COMMENT_PIN_SELECTOR = '[data-mockkit-comment-pin="true"]'
const commentLayer = createSharedPinLayer('comment')

let comments: CommentPinPayload[] = []
let visible = true
let commentVisibilityScope: CommentVisibilityScope = { past: true, resolved: true }
let scheduledRenderFrameId: number | null = null
let hasPositionObservers = false
let resizeObserver: ResizeObserver | null = null
let observedAnchors: Element[] = []
let lastRenderKey = ''

export function createCommentController(): CommentController {
  initPositionObservers()
  onLocaleChange(() => {
    lastRenderKey = ''
    scheduleRender()
  })
  return {
    setComments(nextComments) {
      comments = nextComments
      scheduleRender()
    },
    setCommentVisibility(nextVisible) {
      visible = nextVisible
      scheduleRender()
    },
    setCommentVisibilityScope(nextScope) {
      commentVisibilityScope = { ...commentVisibilityScope, ...nextScope }
      scheduleRender()
    },
    openCommentPopup(commentId) {
      focusCommentPin(commentId, scheduleRender, 4)
    },
  }
}

function initPositionObservers(): void {
  if (hasPositionObservers) {
    return
  }

  hasPositionObservers = true
  window.addEventListener(
    'resize',
    () => {
      scheduleRender()
    },
    { passive: true },
  )
  window.addEventListener('popstate', () => {
    postRefreshRequest('popstate')
  })
}

function scheduleRender(): void {
  if (scheduledRenderFrameId !== null) {
    return
  }

  scheduledRenderFrameId = window.requestAnimationFrame(() => {
    scheduledRenderFrameId = null
    renderCommentPins()
  })
}

function renderCommentPins(): void {
  const scopedComments = applyCommentVisibilityScope(comments, commentVisibilityScope)
  const resolvedComments = visible ? resolveComments(scopedComments) : []
  const nextRenderKey = buildRenderKey(visible, resolvedComments)
  if (nextRenderKey === lastRenderKey) {
    return
  }
  lastRenderKey = nextRenderKey

  if (!visible || resolvedComments.length === 0) {
    commentLayer.update({ visible, renderKey: nextRenderKey, items: [] })
    removeExistingPins()
    updateObservedAnchors([])
    return
  }

  const items = resolvedComments.map(createRenderItem)
  commentLayer.update({ visible, renderKey: nextRenderKey, items })
  removeExistingPins()

  updateObservedAnchors(resolvedComments.map(entry => entry.anchor))
}

function removeExistingPins(): void {
  const pins = document.querySelectorAll(COMMENT_PIN_SELECTOR)
  pins.forEach(pin => pin.remove())
}

function updateObservedAnchors(nextAnchors: Element[]): void {
  if (typeof ResizeObserver === 'undefined') {
    return
  }

  const hasSameAnchors =
    nextAnchors.length === observedAnchors.length &&
    nextAnchors.every((anchor, index) => anchor === observedAnchors[index])

  if (hasSameAnchors) {
    return
  }

  if (!resizeObserver) {
    resizeObserver = new ResizeObserver(() => {
      scheduleRender()
    })
  }

  resizeObserver.disconnect()
  nextAnchors.forEach(anchor => resizeObserver?.observe(anchor))
  observedAnchors = nextAnchors
}
