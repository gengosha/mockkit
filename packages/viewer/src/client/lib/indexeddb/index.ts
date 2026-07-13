import { ViewerDatabase } from './ViewerDatabase'
import type { ActionBarPosition, UiState, UiStateRecord, VirtualDeviceState } from './types'
import { UI_STATE_KEY } from './types'

const defaultUiState: UiState = {
  isExplorerSideBarVisible: true,
  isInspectorSideBarVisible: true,
  isNoteCommentVisible: true,
  virtualDevice: 'pc',
  virtualDeviceStates: {},
  actionBarPosition: {
    xRatio: 0.5,
    yRatio: 0.95,
  },
}

let viewerDatabase: ViewerDatabase | null = null
const uiStateWriteQueueByKey = new Map<string, Promise<void>>()

function getViewerDatabase(): ViewerDatabase {
  if (!viewerDatabase) {
    viewerDatabase = new ViewerDatabase()
  }

  return viewerDatabase
}

function toUiState(record: UiStateRecord | undefined): UiState {
  if (!record) {
    return defaultUiState
  }

  const virtualDeviceStates =
    record.virtualDeviceStates && typeof record.virtualDeviceStates === 'object' ? record.virtualDeviceStates : {}

  const actionBarPosition = toActionBarPosition(record.actionBarPosition)

  return {
    isExplorerSideBarVisible:
      typeof record.isExplorerSideBarVisible === 'boolean'
        ? record.isExplorerSideBarVisible
        : defaultUiState.isExplorerSideBarVisible,
    isInspectorSideBarVisible:
      typeof record.isInspectorSideBarVisible === 'boolean'
        ? record.isInspectorSideBarVisible
        : defaultUiState.isInspectorSideBarVisible,
    isNoteCommentVisible:
      typeof record.isNoteCommentVisible === 'boolean'
        ? record.isNoteCommentVisible
        : defaultUiState.isNoteCommentVisible,
    virtualDevice: typeof record.virtualDevice === 'string' ? record.virtualDevice : defaultUiState.virtualDevice,
    virtualDeviceStates,
    actionBarPosition,
  }
}

function normalizeRatio(value: number, fallback: number): number {
  if (!Number.isFinite(value)) {
    return fallback
  }

  return Math.max(Math.min(value, 1), 0)
}

function toActionBarPosition(position: UiStateRecord['actionBarPosition'] | undefined): ActionBarPosition {
  if (!position || typeof position !== 'object') {
    return defaultUiState.actionBarPosition
  }

  return {
    xRatio:
      typeof position.xRatio === 'number'
        ? normalizeRatio(position.xRatio, defaultUiState.actionBarPosition.xRatio)
        : defaultUiState.actionBarPosition.xRatio,
    yRatio:
      typeof position.yRatio === 'number'
        ? normalizeRatio(position.yRatio, defaultUiState.actionBarPosition.yRatio)
        : defaultUiState.actionBarPosition.yRatio,
  }
}

export async function getUiState(key = UI_STATE_KEY): Promise<UiState> {
  const database = getViewerDatabase()
  const uiState = await database.uiStates.get(key)
  return toUiState(uiState)
}

export async function saveUiState(uiState: UiState, key = UI_STATE_KEY): Promise<void> {
  await enqueueUiStateWrite(key, () => uiState)
}

async function persistUiState(uiState: UiState, key = UI_STATE_KEY): Promise<void> {
  const database = getViewerDatabase()
  await database.uiStates.put({
    key,
    isExplorerSideBarVisible: uiState.isExplorerSideBarVisible,
    isInspectorSideBarVisible: uiState.isInspectorSideBarVisible,
    isNoteCommentVisible: uiState.isNoteCommentVisible,
    virtualDevice: uiState.virtualDevice,
    virtualDeviceStates: uiState.virtualDeviceStates,
    actionBarPosition: uiState.actionBarPosition,
  })
}

/**
 * Adds a UI state update to the queue.
 * Implemented to prevent inconsistencies that may occur when the state is updated multiple times in a short period.
 */
async function enqueueUiStateWrite(key: string, updater: (currentUiState: UiState) => UiState): Promise<void> {
  const previousQueue = uiStateWriteQueueByKey.get(key) ?? Promise.resolve()
  const currentQueue = previousQueue
    .catch(() => undefined)
    .then(async () => {
      const currentUiState = await getUiState(key)
      const nextUiState = updater(currentUiState)
      await persistUiState(nextUiState, key)
    })

  uiStateWriteQueueByKey.set(key, currentQueue)

  try {
    await currentQueue
  } finally {
    if (uiStateWriteQueueByKey.get(key) === currentQueue) {
      uiStateWriteQueueByKey.delete(key)
    }
  }
}

export async function getExplorerSideBarVisibility(key = UI_STATE_KEY): Promise<boolean> {
  const uiState = await getUiState(key)
  return uiState.isExplorerSideBarVisible
}

export async function saveExplorerSideBarVisibility(
  isExplorerSideBarVisible: boolean,
  key = UI_STATE_KEY,
): Promise<void> {
  await enqueueUiStateWrite(key, currentUiState => ({
    ...currentUiState,
    isExplorerSideBarVisible,
  }))
}

export async function getInspectorSideBarVisibility(key = UI_STATE_KEY): Promise<boolean> {
  const uiState = await getUiState(key)
  return uiState.isInspectorSideBarVisible
}

export async function saveInspectorSideBarVisibility(
  isInspectorSideBarVisible: boolean,
  key = UI_STATE_KEY,
): Promise<void> {
  await enqueueUiStateWrite(key, currentUiState => ({
    ...currentUiState,
    isInspectorSideBarVisible,
  }))
}

export async function getNoteCommentVisibility(key = UI_STATE_KEY): Promise<boolean> {
  const uiState = await getUiState(key)
  return uiState.isNoteCommentVisible
}

export async function saveNoteCommentVisibility(isNoteCommentVisible: boolean, key = UI_STATE_KEY): Promise<void> {
  await enqueueUiStateWrite(key, currentUiState => ({
    ...currentUiState,
    isNoteCommentVisible,
  }))
}

export async function getVirtualDeviceStates(key = UI_STATE_KEY): Promise<Record<string, VirtualDeviceState>> {
  const uiState = await getUiState(key)
  return uiState.virtualDeviceStates
}

export async function getVirtualDevice(key = UI_STATE_KEY): Promise<string> {
  const uiState = await getUiState(key)
  return uiState.virtualDevice
}

export async function saveVirtualDeviceState(
  virtualDevice: string,
  state: VirtualDeviceState,
  key = UI_STATE_KEY,
): Promise<void> {
  await enqueueUiStateWrite(key, currentUiState => ({
    ...currentUiState,
    virtualDeviceStates: {
      ...currentUiState.virtualDeviceStates,
      [virtualDevice]: state,
    },
  }))
}

export async function saveVirtualDevice(virtualDevice: string, key = UI_STATE_KEY): Promise<void> {
  await enqueueUiStateWrite(key, currentUiState => ({
    ...currentUiState,
    virtualDevice,
  }))
}

export async function getActionBarPosition(key = UI_STATE_KEY): Promise<ActionBarPosition> {
  const uiState = await getUiState(key)
  return uiState.actionBarPosition
}

export async function saveActionBarPosition(actionBarPosition: ActionBarPosition, key = UI_STATE_KEY): Promise<void> {
  await enqueueUiStateWrite(key, currentUiState => ({
    ...currentUiState,
    actionBarPosition: {
      xRatio: normalizeRatio(actionBarPosition.xRatio, currentUiState.actionBarPosition.xRatio),
      yRatio: normalizeRatio(actionBarPosition.yRatio, currentUiState.actionBarPosition.yRatio),
    },
  }))
}

export type { ActionBarPosition, UiState } from './types'
