<template>
  <div class="flex h-screen w-full">
    <Transition name="explorer">
      <ExplorerSideBar
        v-if="isExplorerOpen"
        class="relative z-30"
        :manifest="manifest"
        :site-id="siteId"
        :site-version="siteVersion"
        :site-versions="siteVersions"
        :selected-path="selectedExplorerPath"
        @collapse="isExplorerOpen = false"
        @site-version-change="handleSiteVersionChange"
        @site-version-delete="version => void handleSiteVersionDelete(version)"
      />
    </Transition>
    <button
      v-if="!isExplorerOpen"
      type="button"
      :title="t('page.expandExplorer')"
      :aria-label="t('page.expandExplorer')"
      class="fixed top-4 left-4 z-20 flex h-10 w-10 items-center justify-center rounded-full bg-mist-800 text-white shadow-sm shadow-black/25 hover:bg-mist-700"
      @click="isExplorerOpen = true"
    >
      <i class="bi bi-layout-sidebar text-lg leading-none" aria-hidden="true"></i>
    </button>
    <IframeViewport
      ref="iframeViewportRef"
      :original-path="originalPath"
      :iframe-style="iframeStyle"
      :iframe-wrapper-style="iframeWrapperStyle"
      :is-virtual-device-mode="!isPcDevice"
      @resize="handleViewportResize"
      @load="handleIframeLoad"
      @href-change="handleIframeHrefChange"
    />
    <Transition name="comment">
      <InspectorSideBar
        v-if="isCommentOpen"
        class="relative z-10 ml-auto"
        :original-path="lastObservedIframeHref ?? originalPath"
        :comments="currentPathComments"
        :dev-notes="currentPathDevNotes"
        :can-use-comment-functionality="canUseCommentFunctionality"
        :comment-visibility-scope="commentVisibilityScope"
        @collapse="isCommentOpen = false"
        @comment-select="handleCommentTileSelect"
        @comment-visibility-scope-change="handleCommentVisibilityScopeChange"
        @dev-note-select="handleDevNoteTileSelect"
      />
    </Transition>
    <button
      v-if="!isCommentOpen"
      type="button"
      :title="t('page.expandComment')"
      :aria-label="t('page.expandComment')"
      class="fixed top-4 right-4 z-20 flex h-10 w-10 items-center justify-center rounded-full bg-mist-800 text-white shadow-sm shadow-black/25 hover:bg-mist-700"
      @click="isCommentOpen = true"
    >
      <i class="bi bi-layout-sidebar-reverse text-lg leading-none" aria-hidden="true"></i>
    </button>
    <ActionModalBar
      v-if="isActionModalOpen"
      :message="t('actionModalBar.relocateCommentMessage')"
      :show-confirm-button="false"
      :show-cancel-button="true"
      :action-bar-position="actionBarPosition"
      @cancel="cancelCommentRelocate"
      @action-bar-position-commit="handleActionBarPositionCommit"
    />
    <ActionToolBar
      v-else
      :zoom-option="zoomOption"
      :virtual-device="virtualDevice"
      :virtual-device-options="virtualDeviceOptions"
      :is-pc-device="isPcDevice"
      :display-width-px="currentViewportWidthPx"
      :is-inspector-mode="isInspectorMode"
      :can-use-comment-functionality="canUseCommentFunctionality"
      :is-note-comment-visible="isNoteCommentVisible"
      :comment-visibility-scope="commentVisibilityScope"
      :action-bar-position="actionBarPosition"
      @virtual-device-change="handleVirtualDeviceChange"
      @zoom-option-change="handleZoomOptionChange"
      @zoom-auto-fit-request="handleZoomAutoFitRequest"
      @custom-width-change="handleCustomWidthChange"
      @inspector-mode-change="handleInspectorModeChange"
      @note-comment-visibility-change="handleNoteCommentVisibilityChange"
      @comment-visibility-scope-change="handleCommentVisibilityScopeChange"
      @action-bar-position-commit="handleActionBarPositionCommit"
    />
  </div>
</template>

<script setup lang="ts">
import type { Manifest, SiteMapItem } from '../interfaces/Manifest'
import type {
  CommentCreateMessageData,
  CommentDeleteMessageData,
  CommentEditMessageData,
  CommentRelocateSelectMessageData,
  CommentRelocateStartMessageData,
  CommentResolveMessageData,
  CommentReplyMessageData,
} from '../../types/comment-message'
import type { CommentPinPayload } from '../../types/comment-pin-payload'
import type { DevNotePinPayload } from '../../types/dev-note-pin-payload'
import type { RefreshRequestMessageData } from '../../types/message'
import type { ZoomOption } from '../../types/zoom-option'
import type { ActionBarPosition } from '../lib/indexeddb'
import { DEVICE_DIMENSIONS } from '../constants/device-dimensions'
import { fillManifestDefaults, isManifest } from '../interfaces/Manifest'
import { decodeSiteIdBase32, getSubdomain, parseSiteSubdomain } from '../../lib/subdomain'
import {
  isCommentCreateMessageData,
  isCommentDeleteMessageData,
  isCommentEditMessageData,
  isCommentRelocateSelectMessageData,
  isCommentRelocateStartMessageData,
  isCommentResolveMessageData,
  isCommentReplyMessageData,
} from '../../types/comment-message'
import { isRefreshRequestMessageData } from '../../types/message'
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import InspectorSideBar from '../components/viewer/InspectorSideBar.vue'
import ExplorerSideBar from '../components/viewer/ExplorerSideBar.vue'
import IframeViewport from '../components/viewer/IframeViewport.vue'
import ActionModalBar from '../components/viewer/ActionModalBar.vue'
import ActionToolBar from '../components/viewer/ActionToolBar.vue'
import {
  createComment,
  createCommentReply,
  deleteParentComment,
  deleteReplyComment,
  listParentCommentsBySiteVersionIds,
  listReplyComments,
  relocateParentComment,
  resolveParentComment,
  updateParentComment,
  updateReplyComment,
} from '../models/comment'
import { deleteSiteVersion, getSiteVersionId, listSiteVersionSummaries, listSiteVersions } from '../models/site-version'
import { getUserProfilesByIds } from '../models/user-profile'
import { getCurrentUserId } from '../models/user'
import { resolveCommentPinColor } from '../../lib/color'
import { parseSiteHash } from '../../lib/hash'
import { normalizePathTrailingSlash } from '../../lib/path'
import {
  getActionBarPosition,
  getExplorerSideBarVisibility,
  getInspectorSideBarVisibility,
  getNoteCommentVisibility,
  getVirtualDevice,
  getVirtualDeviceStates,
  saveActionBarPosition,
  saveExplorerSideBarVisibility,
  saveInspectorSideBarVisibility,
  saveNoteCommentVisibility,
  saveVirtualDevice,
  saveVirtualDeviceState,
} from '../lib/indexeddb'

type IframeViewportExposed = {
  getIframeElement: () => HTMLIFrameElement | null
  isMessageFromIframeSource: (source: MessageEventSource | null) => boolean
  applyVisibility: (visible: boolean) => void
  applyComments: (comments: CommentPinPayload[], visible: boolean) => void
  applyCommentVisibilityScope: (scope: { past: boolean; resolved: boolean }) => void
  setInspectorMode: (enabled: boolean) => void
  setCommentRelocateTarget: (commentId: string | null) => void
  openCommentPopup: (commentId: string) => void
  listDevNotes: () => DevNotePinPayload[]
  openDevNotePopup: (noteId: string) => void
}

defineProps<{
  originalPath: string
}>()

const { t } = useI18n()

const manifest = ref<Manifest | null>(null)
const siteId = ref<string | null>(null)
const encodedSiteId = ref<string | null>(null)
const siteVersion = ref<number | null>(null)
const siteVersionId = ref<string | null>(null)
const siteVersions = ref<number[] | null>(null)
const isExplorerOpen = ref(true)
const isCommentOpen = ref(true)
const isActionModalOpen = ref(false)
const iframeViewportRef = ref<IframeViewportExposed | null>(null)
const lastObservedIframeHref = ref<string | null>(null)
const containerWidthPx = ref(0)
const containerHeightPx = ref(0)
const isInspectorMode = ref(false)
const isNoteCommentVisible = ref(true)
const commentVisibilityScope = ref({ past: true, resolved: true })
const activeCommentRelocateId = ref<string | null>(null)
const currentPathComments = ref<CommentPinPayload[]>([])
const currentPathDevNotes = ref<DevNotePinPayload[]>([])
const virtualDevice = ref<string>('pc')
const virtualWidthPx = ref(1920)
const virtualHeight = ref<number | null>(null)
const hasRestoredVirtualDeviceStates = ref(false)
const zoomOption = ref<ZoomOption>('100')
const virtualDeviceStates = ref<Record<string, { virtualWidth?: number; zoomRatio?: number }>>({})
const actionBarPosition = ref<ActionBarPosition>({
  xRatio: 0.5,
  yRatio: 0.95,
})

const virtualDeviceOptions = DEVICE_DIMENSIONS.map(dimension => dimension.name)
const deviceDimensionByName = new Map(DEVICE_DIMENSIONS.map(dimension => [dimension.name, dimension]))

let isSyncingCommentsForHrefChange = false

const selectedExplorerPath = computed<string | null>(() => {
  const currentPath = lastObservedIframeHref.value
  const currentManifest = manifest.value
  if (!currentPath || !currentManifest) {
    return null
  }

  const normalizationMode = currentManifest.settings.path.normalizeTrailingSlash
  const normalizedCurrentPath = normalizePathTrailingSlash(currentPath, normalizationMode)
  for (const pagePath of flattenPagePaths(currentManifest.sitemap)) {
    const normalizedPagePath = normalizePathTrailingSlash(pagePath, normalizationMode)
    if (normalizedPagePath === normalizedCurrentPath) {
      return pagePath
    }
  }

  return null
})

function flattenPagePaths(items: SiteMapItem[]): string[] {
  return items.flatMap(item => (item.type === 'page' ? [item.path] : flattenPagePaths(item.content)))
}

function handleViewportResize({ width, height }: { width: number; height: number }) {
  containerWidthPx.value = width
  containerHeightPx.value = height
  if (virtualDevice.value === 'pc') {
    applyPcZoomFromVirtualWidth(virtualWidthPx.value)
    return
  }

  const dimension = resolveVirtualDeviceDimension(virtualDevice.value)
  if (!dimension) {
    return
  }

  const savedZoomRatio = virtualDeviceStates.value[virtualDevice.value]?.zoomRatio
  if (typeof savedZoomRatio === 'number' && savedZoomRatio > 0) {
    return
  }

  zoomOption.value = calculateFitZoomOption(dimension.width, dimension.height)
}

const isPcDevice = computed(() => virtualDevice.value === 'pc')
const canUseCommentFunctionality = computed(() => !!siteId.value && siteVersion.value !== null)
const dimensionMode = computed(() => (isPcDevice.value ? 'pc' : 'sp'))

const appliedScale = computed(() => {
  return Math.max(Number(zoomOption.value), 1) / 100
})

const currentViewportWidthPx = computed(() => {
  return Math.max(Math.round(virtualWidthPx.value), 1)
})

const iframeLogicalHeightPx = computed(() =>
  virtualHeight.value === null
    ? Math.max(Math.round(Math.max(containerHeightPx.value, 1) / appliedScale.value), 1)
    : Math.max(Math.round(virtualHeight.value), 1),
)

const iframeStyle = computed(() => ({
  width: `${currentViewportWidthPx.value}px`,
  height: `${iframeLogicalHeightPx.value}px`,
  transform: `scale(${appliedScale.value})`,
  transformOrigin: 'top left',
}))

const iframeWrapperStyle = computed(() => ({
  width: `${Math.max(Math.round(currentViewportWidthPx.value * appliedScale.value), 1)}px`,
  height: `${Math.max(Math.round(iframeLogicalHeightPx.value * appliedScale.value), 1)}px`,
}))

function handleZoomOptionChange(nextOption: ZoomOption) {
  zoomOption.value = nextOption
  if (dimensionMode.value === 'pc') {
    const zoomRatio = Math.max(Number(nextOption), 1) / 100
    const normalizedContainerWidth = Math.max(containerWidthPx.value, 1)
    virtualWidthPx.value = Math.max(Math.round(normalizedContainerWidth / zoomRatio), 1)
    if (hasRestoredVirtualDeviceStates.value) {
      void persistVirtualDeviceState('pc')
    }
    return
  }

  if (hasRestoredVirtualDeviceStates.value) {
    void persistVirtualDeviceState(virtualDevice.value)
  }
}

function handleZoomAutoFitRequest() {
  if (dimensionMode.value !== 'sp') {
    return
  }

  const dimension = resolveVirtualDeviceDimension(virtualDevice.value)
  if (!dimension) {
    return
  }

  zoomOption.value = calculateFitZoomOption(dimension.width, dimension.height)
  if (hasRestoredVirtualDeviceStates.value) {
    void persistVirtualDeviceState(virtualDevice.value)
  }
}

function handleCustomWidthChange(nextWidth: number) {
  if (!isPcDevice.value) {
    return
  }

  const normalizedWidth = Math.max(nextWidth, 1)
  virtualWidthPx.value = normalizedWidth
  applyPcZoomFromVirtualWidth(normalizedWidth)
  if (hasRestoredVirtualDeviceStates.value) {
    void persistVirtualDeviceState('pc')
  }
}

function handleVirtualDeviceChange(nextVirtualDevice: string) {
  if (nextVirtualDevice === virtualDevice.value) {
    return
  }

  virtualDevice.value = nextVirtualDevice
  applyVirtualDeviceState(nextVirtualDevice)
  void persistVirtualDevice(nextVirtualDevice)
}

function resolveVirtualDeviceDimension(deviceName: string) {
  return deviceDimensionByName.get(deviceName) ?? null
}

function applyPcZoomFromVirtualWidth(nextVirtualWidth: number): void {
  const normalizedVirtualWidth = Math.max(nextVirtualWidth, 1)
  virtualWidthPx.value = normalizedVirtualWidth
  const normalizedContainerWidth = Math.max(containerWidthPx.value, 1)
  const calculatedZoomPercent = Math.max((normalizedContainerWidth / normalizedVirtualWidth) * 100, 1)
  zoomOption.value = formatZoomOptionValue(calculatedZoomPercent)
}

function calculateFitZoomOption(width: number, height: number): ZoomOption {
  const widthRatio = Math.max(containerWidthPx.value, 1) / Math.max(width, 1)
  const heightRatio = Math.max(containerHeightPx.value, 1) / Math.max(height, 1)
  const fitRatio = Math.min(widthRatio, heightRatio, 1)
  return formatZoomOptionValue(Math.max(fitRatio * 100, 1))
}

function applyVirtualDeviceState(nextVirtualDevice: string): void {
  if (nextVirtualDevice === 'pc') {
    virtualHeight.value = null
    const savedVirtualWidth = virtualDeviceStates.value.pc?.virtualWidth
    applyPcZoomFromVirtualWidth(
      typeof savedVirtualWidth === 'number' && savedVirtualWidth > 0 ? savedVirtualWidth : 1920,
    )
    if (hasRestoredVirtualDeviceStates.value) {
      void persistVirtualDeviceState('pc')
    }
    return
  }

  const dimension = resolveVirtualDeviceDimension(nextVirtualDevice)
  if (!dimension) {
    return
  }

  virtualWidthPx.value = dimension.width
  virtualHeight.value = dimension.height
  const savedZoomRatio = virtualDeviceStates.value[nextVirtualDevice]?.zoomRatio
  if (typeof savedZoomRatio === 'number' && savedZoomRatio > 0) {
    zoomOption.value = formatZoomOptionValue(savedZoomRatio * 100)
  } else {
    zoomOption.value = calculateFitZoomOption(dimension.width, dimension.height)
  }
  if (hasRestoredVirtualDeviceStates.value) {
    void persistVirtualDeviceState(nextVirtualDevice)
  }
}

function formatZoomOptionValue(value: number): ZoomOption {
  return value.toFixed(6).replace(/\.?0+$/, '') as ZoomOption
}

async function persistVirtualDeviceState(deviceName: string): Promise<void> {
  try {
    if (deviceName === 'pc') {
      const normalizedVirtualWidth = Math.max(Math.round(virtualWidthPx.value), 1)
      virtualDeviceStates.value = {
        ...virtualDeviceStates.value,
        pc: {
          virtualWidth: normalizedVirtualWidth,
        },
      }
      await saveVirtualDeviceState('pc', {
        virtualWidth: normalizedVirtualWidth,
      })
      return
    }

    const zoomRatio = Math.max(Number(zoomOption.value), 1) / 100
    virtualDeviceStates.value = {
      ...virtualDeviceStates.value,
      [deviceName]: {
        zoomRatio,
      },
    }
    await saveVirtualDeviceState(deviceName, {
      zoomRatio,
    })
  } catch {
    console.warn('[mockkit:ui-state] failed to save virtual device state')
  }
}

function handleInspectorModeChange(enabled: boolean) {
  isInspectorMode.value = enabled
  iframeViewportRef.value?.setInspectorMode(enabled)
}

function handleNoteCommentVisibilityChange(visible: boolean) {
  isNoteCommentVisible.value = visible
  iframeViewportRef.value?.applyVisibility(visible)
}

function handleCommentVisibilityScopeChange(scope: { past: boolean; resolved: boolean }) {
  commentVisibilityScope.value = scope
  iframeViewportRef.value?.applyCommentVisibilityScope(scope)
}

async function handleMessageFromIframe(event: MessageEvent) {
  const isFromIframe = iframeViewportRef.value?.isMessageFromIframeSource(event.source) ?? false
  if (!isFromIframe) {
    return
  }

  if (isCommentCreateMessageData(event.data)) {
    await insertCommentFromIframe(event.data)
    return
  }

  if (isCommentReplyMessageData(event.data)) {
    await insertCommentReplyFromIframe(event.data)
    return
  }

  if (isCommentDeleteMessageData(event.data)) {
    await deleteCommentFromIframe(event.data)
    return
  }

  if (isCommentResolveMessageData(event.data)) {
    await resolveCommentFromIframe(event.data)
    return
  }

  if (isCommentEditMessageData(event.data)) {
    await editCommentFromIframe(event.data)
    return
  }

  if (isCommentRelocateStartMessageData(event.data)) {
    beginCommentRelocate(event.data)
    return
  }

  if (isCommentRelocateSelectMessageData(event.data)) {
    await selectCommentRelocateTarget(event.data)
    return
  }

  if (isRefreshRequestMessageData(event.data)) {
    await handleRefreshRequestFromIframe(event.data)
  }
}

async function handleRefreshRequestFromIframe(message: RefreshRequestMessageData): Promise<void> {
  if (message.reason !== 'popstate') {
    return
  }

  iframeViewportRef.value?.applyComments([], isNoteCommentVisible.value)

  lastObservedIframeHref.value = resolveCurrentHrefPath()
  await syncCommentsToIframe()
}

function handleSiteVersionChange(nextVersion: number) {
  if (!encodedSiteId.value || nextVersion === siteVersion.value) {
    return
  }

  const url = new URL(window.location.href)
  const hostnameLabels = url.hostname.split('.').filter(Boolean)
  if (hostnameLabels.length === 0) {
    return
  }

  hostnameLabels[0] = `${encodedSiteId.value}-${nextVersion}`
  url.hostname = hostnameLabels.join('.')
  window.location.assign(url.toString())
}

async function handleSiteVersionDelete(targetVersion: number): Promise<void> {
  if (!siteId.value || siteVersion.value === null) {
    return
  }

  const sortedSiteVersions = [...(siteVersions.value ?? [])].sort((left, right) => right - left)
  if (sortedSiteVersions.length <= 1) {
    return
  }

  const currentIndex = sortedSiteVersions.indexOf(targetVersion)
  if (currentIndex < 0) {
    return
  }

  const previousVersion = sortedSiteVersions[currentIndex + 1]
  if (previousVersion === undefined) {
    return
  }

  const shouldDelete = window.confirm(
    t('explorer.confirmDeleteVersion', {
      version: targetVersion,
    }),
  )
  if (!shouldDelete) {
    return
  }

  const isDeleted = await deleteSiteVersion(siteId.value, targetVersion)
  if (!isDeleted) {
    console.warn('[mockkit:site-version] failed to delete site version')
    return
  }

  handleSiteVersionChange(previousVersion)
}

function getIframeElement(): HTMLIFrameElement | null {
  return iframeViewportRef.value?.getIframeElement() ?? null
}

function resolveSiteContextFromSubdomain() {
  // Use site hash to resolve site context if available
  if (window.location.hash) {
    const parsed = parseSiteHash(window.location.hash)
    if (parsed) {
      console.log('[Page] Resolved site context from site hash', parsed)
      encodedSiteId.value = parsed.siteId
      siteId.value = parsed.siteId
      siteVersion.value = parsed.siteVersion
      return
    }
  }

  // If no site hash is available, fallback to subdomain
  const subdomain = getSubdomain(window.location.hostname)
  if (!subdomain) {
    console.log('[Page] Failed to resolve site context from subdomain', subdomain)
    return
  }

  const parsed = parseSiteSubdomain(subdomain)
  if (!parsed || parsed.siteVersion === undefined) {
    console.log('[Page] Failed to resolve site context from subdomain', subdomain)
    return
  }

  const decodedSiteId = decodeSiteIdBase32(parsed.encodedSiteId)
  if (!decodedSiteId) {
    console.log('[Page] Failed to resolve site context from subdomain', subdomain)
    return
  }

  encodedSiteId.value = parsed.encodedSiteId
  siteId.value = decodedSiteId
  siteVersion.value = parsed.siteVersion
  siteVersionId.value = null
  console.log('[Page] Resolved site context from subdomain', {
    encodedSiteId: parsed.encodedSiteId,
    siteId: decodedSiteId,
    siteVersion: parsed.siteVersion,
  })
}

async function loadSiteVersions() {
  if (!siteId.value) {
    return
  }

  siteVersions.value = await listSiteVersions(siteId.value)
}

async function resolveSiteVersionId(): Promise<string | null> {
  if (siteVersionId.value) {
    return siteVersionId.value
  }
  if (!siteId.value || siteVersion.value === null) {
    return null
  }

  const resolvedSiteVersionId = await getSiteVersionId(siteId.value, siteVersion.value)
  if (!resolvedSiteVersionId) {
    console.warn('[mockkit:comments] failed to resolve site version id')
    return null
  }

  siteVersionId.value = resolvedSiteVersionId
  return siteVersionId.value
}

function resolveCurrentHrefPath(): string | null {
  const iframeElement = getIframeElement()
  if (!iframeElement?.contentWindow) {
    return null
  }

  try {
    const iframeUrl = new URL(iframeElement.contentWindow.location.href)
    return `${iframeUrl.pathname}${iframeUrl.search}`
  } catch {
    return null
  }
}

function normalizeCommentPath(path: string): string {
  return normalizePathTrailingSlash(
    path,
    manifest.value ? manifest.value.settings.path.normalizeTrailingSlash : 'preserve',
  )
}

async function syncCommentsForIframeHrefChange(): Promise<void> {
  if (isSyncingCommentsForHrefChange) {
    return
  }

  isSyncingCommentsForHrefChange = true
  try {
    await syncCommentsToIframe()
  } finally {
    isSyncingCommentsForHrefChange = false
  }
}

async function loadCommentsForCurrentPath(): Promise<CommentPinPayload[]> {
  const currentUserId = await getCurrentUserId()

  const rawPath = resolveCurrentHrefPath()
  if (!rawPath) {
    return []
  }
  const path = normalizeCommentPath(rawPath)

  if (!siteId.value || siteVersion.value === null) {
    return []
  }

  const siteVersionSummaries = await listSiteVersionSummaries(siteId.value)
  if (!siteVersionSummaries || siteVersionSummaries.length === 0) {
    console.warn('[mockkit:comments] failed to load site versions for comment listing')
    return []
  }

  const listedSiteVersionIds = siteVersionSummaries.map(summary => summary.id)
  const pastSiteVersionIds = new Set(
    siteVersionSummaries.filter(summary => summary.version !== siteVersion.value).map(summary => summary.id),
  )

  const parsedComments = await listParentCommentsBySiteVersionIds(listedSiteVersionIds, path)
  if (!parsedComments) {
    console.warn('[mockkit:comments] failed to load comments')
    return []
  }

  const parentCommentIds = parsedComments.map(comment => comment.id)
  const parsedReplies = await listReplyComments(parentCommentIds)
  if (!parsedReplies) {
    console.warn('[mockkit:comments] failed to load replies')
  }
  const replies = parsedReplies ?? []

  const userIds = [
    ...new Set([...parsedComments, ...replies].map(comment => comment.userId).filter((id): id is string => !!id)),
  ]
  const userProfileById = await getUserProfilesByIds(userIds)
  if (!userProfileById) {
    console.warn('[mockkit:comments] failed to load user profiles')
  }

  const repliesByParentId = new Map<
    string,
    {
      id: string
      content: string
      name: string
      avatarUrl: string | null
      createdAt: string
      canManage: boolean
    }[]
  >()
  replies.forEach(row => {
    const profile = row.userId ? userProfileById?.get(row.userId) : null
    const currentReplies = repliesByParentId.get(row.parentId) ?? []
    currentReplies.push({
      id: row.id,
      content: row.content,
      name: profile?.name ?? t('page.unknownUserName'),
      avatarUrl: profile?.avatarUrl ?? null,
      createdAt: row.createdAt,
      canManage: !!currentUserId && row.userId === currentUserId,
    })
    repliesByParentId.set(row.parentId, currentReplies)
  })
  repliesByParentId.forEach(replies => {
    replies.sort((a, b) => {
      const aTime = Date.parse(a.createdAt)
      const bTime = Date.parse(b.createdAt)
      if (Number.isNaN(aTime) || Number.isNaN(bTime)) {
        return a.createdAt.localeCompare(b.createdAt)
      }
      return aTime - bTime
    })
  })

  return parsedComments.map(row => {
    const profile = row.userId ? userProfileById?.get(row.userId) : null
    return {
      id: row.id,
      selector: row.selector,
      content: row.content,
      name: profile?.name ?? t('page.unknownUserName'),
      avatarUrl: profile?.avatarUrl ?? null,
      createdAt: row.createdAt,
      color: resolveCommentPinColor(row.userId ?? row.id),
      canManage: !!currentUserId && row.userId === currentUserId,
      canResolve: !!currentUserId,
      isPastVersion: pastSiteVersionIds.has(row.siteVersionId),
      isResolved: row.resolvedAt !== null,
      replies: repliesByParentId.get(row.id) ?? [],
    }
  })
}

async function syncCommentsToIframe(): Promise<void> {
  const comments = await loadCommentsForCurrentPath()
  currentPathComments.value = comments

  const viewport = iframeViewportRef.value
  if (!viewport) {
    return
  }
  viewport.applyComments(comments, isNoteCommentVisible.value)
  viewport.applyCommentVisibilityScope(commentVisibilityScope.value)
  currentPathDevNotes.value = viewport.listDevNotes()
}

async function insertCommentFromIframe(message: CommentCreateMessageData): Promise<void> {
  const currentSiteVersionId = await resolveSiteVersionId()
  if (!currentSiteVersionId) {
    return
  }

  const rawPath = resolveCurrentHrefPath()
  if (!rawPath) {
    return
  }
  const path = normalizeCommentPath(rawPath)

  const isCreated = await createComment({
    siteVersionId: currentSiteVersionId,
    path,
    selector: message.selector,
    content: message.comment,
  })

  if (!isCreated) {
    console.warn('[mockkit:comment:create] failed to insert comment')
    return
  }

  await syncCommentsToIframe()
}

async function insertCommentReplyFromIframe(message: CommentReplyMessageData): Promise<void> {
  const currentSiteVersionId = await resolveSiteVersionId()
  if (!currentSiteVersionId) {
    return
  }

  const isCreated = await createCommentReply({
    siteVersionId: currentSiteVersionId,
    parentId: message.parentId,
    content: message.comment,
  })

  if (!isCreated) {
    console.warn('[mockkit:comment:reply] failed to insert reply')
    return
  }

  await syncCommentsToIframe()
}

async function deleteCommentFromIframe(message: CommentDeleteMessageData): Promise<void> {
  const isDeleted =
    message.target === 'reply'
      ? await deleteReplyComment({
          replyCommentId: message.id,
        })
      : await deleteParentComment({
          parentCommentId: message.id,
        })

  if (!isDeleted) {
    console.warn(
      message.target === 'reply'
        ? '[mockkit:comment:delete] failed to delete reply'
        : '[mockkit:comment:delete] failed to delete comment thread',
    )
    return
  }

  await syncCommentsToIframe()
}

async function resolveCommentFromIframe(message: CommentResolveMessageData): Promise<void> {
  const currentSiteVersionId = await resolveSiteVersionId()
  if (!currentSiteVersionId) {
    return
  }

  const isResolved = await resolveParentComment({
    parentCommentId: message.id,
    resolved: message.resolved,
  })

  if (!isResolved) {
    console.warn('[mockkit:comment:resolve] failed to update comment resolve state')
    return
  }

  await syncCommentsToIframe()
}

async function editCommentFromIframe(message: CommentEditMessageData): Promise<void> {
  const currentSiteVersionId = await resolveSiteVersionId()
  if (!currentSiteVersionId) {
    return
  }

  const isUpdated =
    message.target === 'reply'
      ? await updateReplyComment({
          siteVersionId: currentSiteVersionId,
          replyCommentId: message.id,
          content: message.comment,
        })
      : await updateParentComment({
          siteVersionId: currentSiteVersionId,
          parentCommentId: message.id,
          content: message.comment,
        })

  if (!isUpdated) {
    console.warn(
      message.target === 'reply'
        ? '[mockkit:comment:edit] failed to update reply'
        : '[mockkit:comment:edit] failed to update comment',
    )
    return
  }

  await syncCommentsToIframe()
}

function beginCommentRelocate(message: CommentRelocateStartMessageData): void {
  activeCommentRelocateId.value = message.id
  isActionModalOpen.value = true
  handleInspectorModeChange(true)
  iframeViewportRef.value?.setCommentRelocateTarget(message.id)
}

async function restoreCommentPopup(commentId: string): Promise<void> {
  iframeViewportRef.value?.openCommentPopup(commentId)
}

async function endCommentRelocateSession(commentId: string, shouldSyncComments: boolean): Promise<void> {
  activeCommentRelocateId.value = null
  isActionModalOpen.value = false
  iframeViewportRef.value?.setCommentRelocateTarget(null)
  handleInspectorModeChange(false)

  if (shouldSyncComments) {
    await syncCommentsToIframe()
  }
  await restoreCommentPopup(commentId)
}

async function cancelCommentRelocate(): Promise<void> {
  if (!activeCommentRelocateId.value) {
    return
  }
  await endCommentRelocateSession(activeCommentRelocateId.value, false)
}

async function selectCommentRelocateTarget(message: CommentRelocateSelectMessageData): Promise<void> {
  if (!activeCommentRelocateId.value || activeCommentRelocateId.value !== message.id) {
    return
  }

  const currentSiteVersionId = await resolveSiteVersionId()
  const rawPath = resolveCurrentHrefPath()
  if (!currentSiteVersionId || !rawPath) {
    await endCommentRelocateSession(message.id, false)
    return
  }
  const path = normalizeCommentPath(rawPath)

  const isRelocated = await relocateParentComment({
    siteVersionId: currentSiteVersionId,
    parentCommentId: message.id,
    selector: message.selector,
    path,
  })
  if (!isRelocated) {
    console.warn('[mockkit:comment:relocate] failed to relocate comment')
    await endCommentRelocateSession(message.id, false)
    return
  }

  await endCommentRelocateSession(message.id, true)
}

function handleIframeLoad({ href }: { href: string | null }): void {
  lastObservedIframeHref.value = href
  void syncCommentsToIframe()
}

function handleIframeHrefChange({ href }: { href: string }): void {
  lastObservedIframeHref.value = href
  void syncCommentsForIframeHrefChange()
}

function handleCommentTileSelect(commentId: string): void {
  iframeViewportRef.value?.openCommentPopup(commentId)
}

function handleDevNoteTileSelect(noteId: string): void {
  iframeViewportRef.value?.openDevNotePopup(noteId)
}

async function restoreCommentSidebarVisibility(): Promise<void> {
  try {
    isCommentOpen.value = await getInspectorSideBarVisibility()
  } catch {
    console.warn('[mockkit:ui-state] failed to restore comment sidebar visibility')
  }
}

async function restoreExplorerSidebarVisibility(): Promise<void> {
  try {
    isExplorerOpen.value = await getExplorerSideBarVisibility()
  } catch {
    console.warn('[mockkit:ui-state] failed to restore explorer sidebar visibility')
  }
}

async function restoreNoteCommentVisibility(): Promise<void> {
  try {
    isNoteCommentVisible.value = await getNoteCommentVisibility()
  } catch {
    console.warn('[mockkit:ui-state] failed to restore note comment visibility')
  }
}

async function restoreVirtualDeviceStates(): Promise<void> {
  try {
    virtualDeviceStates.value = await getVirtualDeviceStates()
  } catch {
    console.warn('[mockkit:ui-state] failed to restore virtual device states')
  } finally {
    // Re-apply the current device state after restoring per-device settings,
    // so mobile zoom restoration is not overwritten by the initial fit zoom.
    applyVirtualDeviceState(virtualDevice.value)
    hasRestoredVirtualDeviceStates.value = true
  }
}

async function restoreVirtualDevice(): Promise<void> {
  try {
    const savedVirtualDevice = await getVirtualDevice()
    const isKnownDevice = savedVirtualDevice === 'pc' || deviceDimensionByName.has(savedVirtualDevice)
    virtualDevice.value = isKnownDevice ? savedVirtualDevice : 'pc'
    applyVirtualDeviceState(virtualDevice.value)
  } catch {
    console.warn('[mockkit:ui-state] failed to restore virtual device')
    virtualDevice.value = 'pc'
    applyVirtualDeviceState('pc')
  }
}

async function persistCommentSidebarVisibility(nextIsCommentOpen: boolean): Promise<void> {
  try {
    await saveInspectorSideBarVisibility(nextIsCommentOpen)
  } catch {
    console.warn('[mockkit:ui-state] failed to save comment sidebar visibility')
  }
}

async function persistExplorerSidebarVisibility(nextIsExplorerOpen: boolean): Promise<void> {
  try {
    await saveExplorerSideBarVisibility(nextIsExplorerOpen)
  } catch {
    console.warn('[mockkit:ui-state] failed to save explorer sidebar visibility')
  }
}

async function persistNoteCommentVisibility(nextIsNoteCommentVisible: boolean): Promise<void> {
  try {
    await saveNoteCommentVisibility(nextIsNoteCommentVisible)
  } catch {
    console.warn('[mockkit:ui-state] failed to save note comment visibility')
  }
}

async function persistVirtualDevice(nextVirtualDevice: string): Promise<void> {
  try {
    await saveVirtualDevice(nextVirtualDevice)
  } catch {
    console.warn('[mockkit:ui-state] failed to save virtual device')
  }
}

async function restoreActionBarPosition(): Promise<void> {
  try {
    actionBarPosition.value = await getActionBarPosition()
  } catch {
    console.warn('[mockkit:ui-state] failed to restore action bar position')
  }
}

async function persistActionBarPosition(position: ActionBarPosition): Promise<void> {
  try {
    await saveActionBarPosition(position)
  } catch {
    console.warn('[mockkit:ui-state] failed to save action bar position')
  }
}

function handleActionBarPositionCommit(position: ActionBarPosition): void {
  actionBarPosition.value = position
  void persistActionBarPosition(position)
}

watch(isExplorerOpen, nextIsExplorerOpen => {
  void persistExplorerSidebarVisibility(nextIsExplorerOpen)
})

watch(isCommentOpen, nextIsCommentOpen => {
  void persistCommentSidebarVisibility(nextIsCommentOpen)
})

watch(isNoteCommentVisible, nextIsNoteCommentVisible => {
  void persistNoteCommentVisibility(nextIsNoteCommentVisible)
})

watch(canUseCommentFunctionality, nextCanUseInspectorMode => {
  if (nextCanUseInspectorMode) {
    return
  }
  handleInspectorModeChange(false)
})

// When the selected path in the explorer sidebar changes, update the URL in the address bar accordingly
watch(selectedExplorerPath, nextSelectedPath => {
  if (!nextSelectedPath) {
    return
  }

  const normalizedPath = nextSelectedPath.replace(/^\/+/, '')
  const destinationPath = normalizedPath ? `/~/${normalizedPath}` : '/~/'
  const nextDisplayedUrl = `${destinationPath}${window.location.hash}`
  const currentDisplayedUrl = `${window.location.pathname}${window.location.search}${window.location.hash}`
  if (nextDisplayedUrl === currentDisplayedUrl) {
    return
  }

  window.history.replaceState(window.history.state, '', nextDisplayedUrl)
})

onMounted(async () => {
  window.addEventListener('message', handleMessageFromIframe)

  await restoreExplorerSidebarVisibility()
  await restoreCommentSidebarVisibility()
  await restoreNoteCommentVisibility()
  await restoreActionBarPosition()
  await restoreVirtualDevice()
  await restoreVirtualDeviceStates()

  const response = await fetch('/mockkit-manifest.json')
  const json = await response.json()
  if (isManifest(json)) {
    manifest.value = fillManifestDefaults(json)
  }

  resolveSiteContextFromSubdomain()
  await loadSiteVersions()
  await resolveSiteVersionId()
})

onBeforeUnmount(() => {
  window.removeEventListener('message', handleMessageFromIframe)
})
</script>

<style scoped>
.explorer-enter-active,
.explorer-leave-active {
  transition:
    transform 0.2s ease,
    opacity 0.2s ease;
}

.explorer-enter-from,
.explorer-leave-to {
  opacity: 0;
  transform: translateX(-100%);
}

.comment-enter-active,
.comment-leave-active {
  transition:
    transform 0.2s ease,
    opacity 0.2s ease;
}

.comment-enter-from,
.comment-leave-to {
  opacity: 0;
  transform: translateX(100%);
}
</style>
