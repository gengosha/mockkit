<template>
  <div ref="iframeViewportRef" :class="viewportClass">
    <div :class="viewportInnerClass">
      <div :style="iframeWrapperStyle" class="relative shrink-0 overflow-hidden">
        <iframe
          ref="iframeRef"
          :src="originalPath"
          class="absolute top-0 left-0 block border-0"
          :style="iframeStyle"
          @load="handleIframeLoad"
        />
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import type { CommentPinPayload } from '../../../types/comment-pin-payload'
import type { DevNotePinPayload } from '../../../types/dev-note-pin-payload'
import type { MockkitWindow } from '../../../types/mockkit-window'
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { useScriptInjection } from '../../composables/useScriptInjection'
import { useStyleInjection } from '../../composables/useStyleInjection'

type CommentVisibilityScope = {
  past: boolean
  resolved: boolean
}

const emit = defineEmits<{
  load: [payload: { href: string | null }]
  resize: [payload: { width: number; height: number }]
  hrefChange: [payload: { href: string }]
}>()

const iframeRef = ref<HTMLIFrameElement | null>(null)
const iframeViewportRef = ref<HTMLDivElement | null>(null)

const props = defineProps<{
  originalPath: string
  iframeStyle: Record<string, string>
  iframeWrapperStyle: Record<string, string>
  isVirtualDeviceMode: boolean
}>()

const viewportClass = computed(() =>
  props.isVirtualDeviceMode ? 'fixed inset-0 z-0 overflow-auto bg-mist-900' : 'flex-1 overflow-auto',
)

const viewportInnerClass = computed(() =>
  props.isVirtualDeviceMode
    ? 'flex min-h-full min-w-full items-center justify-center p-6'
    : 'h-full w-full overflow-hidden',
)

const IFRAME_HREF_POLL_INTERVAL_MS = 50
let resizeObserver: ResizeObserver | null = null
let iframeHrefPollTimerId: number | null = null
let lastObservedIframeHref: string | null = null

useStyleInjection(iframeRef)
useScriptInjection(iframeRef)

function emitViewportSize(): void {
  const viewport = iframeViewportRef.value
  if (!viewport) {
    return
  }
  emit('resize', {
    width: viewport.clientWidth,
    height: viewport.clientHeight,
  })
}

function getIframeElement(): HTMLIFrameElement | null {
  return iframeRef.value
}

function getIframeMockkitWindow(): MockkitWindow | null {
  const iframeWindow = iframeRef.value?.contentWindow as MockkitWindow | null | undefined
  if (!iframeWindow) {
    return null
  }
  return iframeWindow
}

function resolveCurrentHrefPath(): string | null {
  const iframeWindow = getIframeMockkitWindow()
  if (!iframeWindow) {
    return null
  }
  try {
    const iframeUrl = new URL(iframeWindow.location.href)
    return `${iframeUrl.pathname}${iframeUrl.search}`
  } catch {
    return null
  }
}

function pollIframeHrefChange(): void {
  const currentHref = resolveCurrentHrefPath()
  if (!currentHref) {
    return
  }
  if (!lastObservedIframeHref) {
    lastObservedIframeHref = currentHref
    return
  }
  if (currentHref === lastObservedIframeHref) {
    return
  }
  lastObservedIframeHref = currentHref
  emit('hrefChange', { href: currentHref })
}

function startIframeHrefPolling(): void {
  stopIframeHrefPolling()
  iframeHrefPollTimerId = window.setInterval(() => {
    pollIframeHrefChange()
  }, IFRAME_HREF_POLL_INTERVAL_MS)
}

function stopIframeHrefPolling(): void {
  if (iframeHrefPollTimerId === null) {
    return
  }
  window.clearInterval(iframeHrefPollTimerId)
  iframeHrefPollTimerId = null
}

function handleIframeLoad(): void {
  const href = resolveCurrentHrefPath()
  lastObservedIframeHref = href
  emit('load', { href })
}

function isMessageFromIframeSource(source: MessageEventSource | null): boolean {
  return source === iframeRef.value?.contentWindow
}

function applyVisibility(visible: boolean, retryCount = 4): void {
  const iframeWindow = getIframeMockkitWindow()
  if (!iframeWindow) {
    return
  }
  if (iframeWindow.__mockkit?.setCommentVisibility || iframeWindow.__mockkit?.setNoteVisibility) {
    iframeWindow.__mockkit?.setCommentVisibility?.(visible)
    iframeWindow.__mockkit?.setNoteVisibility?.(visible)
    return
  }
  if (retryCount <= 0) {
    return
  }
  window.setTimeout(() => {
    applyVisibility(visible, retryCount - 1)
  }, 150)
}

function applyComments(comments: CommentPinPayload[], visible: boolean, retryCount = 4): void {
  const iframeWindow = getIframeMockkitWindow()
  if (!iframeWindow) {
    return
  }
  if (iframeWindow.__mockkit?.setComments) {
    iframeWindow.__mockkit.setComments(comments)
    applyVisibility(visible)
    return
  }
  if (retryCount <= 0) {
    return
  }
  window.setTimeout(() => {
    applyComments(comments, visible, retryCount - 1)
  }, 150)
}

function applyCommentVisibilityScope(scope: CommentVisibilityScope, retryCount = 4): void {
  const iframeWindow = getIframeMockkitWindow()
  if (!iframeWindow) {
    return
  }
  if (iframeWindow.__mockkit?.setCommentVisibilityScope) {
    iframeWindow.__mockkit.setCommentVisibilityScope(scope)
    return
  }
  if (retryCount <= 0) {
    return
  }
  window.setTimeout(() => {
    applyCommentVisibilityScope(scope, retryCount - 1)
  }, 150)
}

function setInspectorMode(enabled: boolean): void {
  const iframeWindow = getIframeMockkitWindow()
  iframeWindow?.__mockkit?.setInspectorMode?.(enabled)
}

function setCommentRelocateTarget(commentId: string | null): void {
  const iframeWindow = getIframeMockkitWindow()
  iframeWindow?.__mockkit?.setCommentRelocateTarget?.(commentId)
}

function openCommentPopup(commentId: string): void {
  const iframeWindow = getIframeMockkitWindow()
  iframeWindow?.__mockkit?.openCommentPopup?.(commentId)
}

function listDevNotes(): DevNotePinPayload[] {
  const iframeWindow = getIframeMockkitWindow()
  return iframeWindow?.__mockkit?.listDevNotes?.() ?? []
}

function openDevNotePopup(noteId: string): void {
  const iframeWindow = getIframeMockkitWindow()
  iframeWindow?.__mockkit?.openDevNotePopup?.(noteId)
}

onMounted(() => {
  emitViewportSize()
  startIframeHrefPolling()
  if (typeof ResizeObserver !== 'undefined' && iframeViewportRef.value) {
    resizeObserver = new ResizeObserver(emitViewportSize)
    resizeObserver.observe(iframeViewportRef.value)
  }
})

onBeforeUnmount(() => {
  stopIframeHrefPolling()
  resizeObserver?.disconnect()
})

defineExpose({
  getIframeElement,
  isMessageFromIframeSource,
  applyVisibility,
  applyComments,
  applyCommentVisibilityScope,
  setInspectorMode,
  setCommentRelocateTarget,
  openCommentPopup,
  listDevNotes,
  openDevNotePopup,
})
</script>
