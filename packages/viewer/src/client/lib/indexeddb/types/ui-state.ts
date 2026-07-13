export const UI_STATE_KEY = 'viewer'

export type VirtualDeviceState = PcVirtualDeviceState | MobileVirtualDeviceState
type PcVirtualDeviceState = { virtualWidth: number }
type MobileVirtualDeviceState = { zoomRatio: number }
export type ActionBarPosition = {
  xRatio: number
  yRatio: number
}

export type UiState = {
  isExplorerSideBarVisible: boolean
  isInspectorSideBarVisible: boolean
  isNoteCommentVisible: boolean
  virtualDevice: string
  virtualDeviceStates: Record<string, VirtualDeviceState>
  actionBarPosition: ActionBarPosition
}

export type UiStateRecord = {
  key: string
  isExplorerSideBarVisible: boolean
  isInspectorSideBarVisible: boolean
  isNoteCommentVisible: boolean
  virtualDevice: string
  virtualDeviceStates: Record<string, VirtualDeviceState>
  actionBarPosition: ActionBarPosition
}
