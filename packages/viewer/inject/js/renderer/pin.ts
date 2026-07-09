import { getLocale, onLocaleChange, t } from '../i18n'
import { createShadowHost, getDeepActiveElement, isNodeInsideHost } from '../lib/shadow-dom'
import type { PinPosition } from '../pin/coords'
import { calculatePinCoordinates } from '../pin/coords'

const SHARED_PIN_SELECTOR = '[data-mockkit-shared-pin="true"]'
const POPUP_MARGIN_PX = 8
const HIDE_POPUP_DELAY_MS = 80
const GROUP_DISTANCE_PX = 15

type SharedPinSummary = {
  kind: 'note' | 'comment'
  label: string
  color?: string
}

export type SharedPinRenderItem = {
  id: string
  anchorRect: DOMRect
  position: PinPosition
  getMountRoot?: () => HTMLElement
  renderPin: () => HTMLDivElement
  createDetailPopup: () => HTMLDivElement | null
  mountDetailPopup?: (popup: HTMLDivElement) => void
  summary: SharedPinSummary
}

type SharedLayerState = {
  visible: boolean
  renderKey: string
  items: SharedPinRenderItem[]
}

type SharedPinLayerUpdate = {
  visible: boolean
  renderKey: string
  items: SharedPinRenderItem[]
}

type PreparedPin = {
  item: SharedPinRenderItem
  pin: HTMLDivElement
  mountRoot: HTMLElement
  useFixedPosition: boolean
  top: number
  left: number
  width: number
  height: number
  centerX: number
  centerY: number
}

type Cluster = {
  members: PreparedPin[]
}

type SharedPinRendererWindow = Window & {
  __mockkitSharedPinRendererManager__?: SharedPinRendererManager
  __mockkitSharedPinRendererLocaleHooked__?: boolean
}

class SharedPinRendererManager {
  private layerStates = new Map<string, SharedLayerState>()
  private scheduledFrameId: number | null = null
  private lastGlobalRenderKey = ''
  private activePopup: HTMLDivElement | null = null
  private hidePopupTimerId: number | null = null

  registerLayer(layerId: string): SharedPinLayer {
    if (!this.layerStates.has(layerId)) {
      this.layerStates.set(layerId, { visible: true, renderKey: 'visible:empty', items: [] })
    }

    return {
      update: (next: SharedPinLayerUpdate) => {
        this.layerStates.set(layerId, {
          visible: next.visible,
          renderKey: next.renderKey,
          items: next.items,
        })
        this.scheduleRender()
      },
      scheduleRender: () => {
        this.scheduleRender()
      },
      dispose: () => {
        this.layerStates.delete(layerId)
        this.scheduleRender()
      },
    }
  }

  requestRender(): void {
    this.scheduleRender()
  }

  private scheduleRender(): void {
    if (this.scheduledFrameId !== null) {
      return
    }

    this.scheduledFrameId = window.requestAnimationFrame(() => {
      this.scheduledFrameId = null
      this.render()
    })
  }

  private render(): void {
    const globalRenderKey = this.buildGlobalRenderKey()
    if (globalRenderKey === this.lastGlobalRenderKey) {
      return
    }
    this.lastGlobalRenderKey = globalRenderKey

    this.removeExistingPins()
    this.removePopup()

    const visibleItems = this.collectVisibleItems()
    if (visibleItems.length === 0) {
      return
    }

    const preparedPins = visibleItems.map(item => this.preparePin(item))
    const preparedPinsByMountRoot = new Map<HTMLElement, PreparedPin[]>()
    preparedPins.forEach(prepared => {
      const existing = preparedPinsByMountRoot.get(prepared.mountRoot)
      if (existing) {
        existing.push(prepared)
        return
      }
      preparedPinsByMountRoot.set(prepared.mountRoot, [prepared])
    })

    preparedPinsByMountRoot.forEach(preparedPinsInRoot => {
      const clusters = buildClusters(preparedPinsInRoot, GROUP_DISTANCE_PX)
      clusters.forEach(cluster => {
        if (cluster.members.length === 1) {
          const only = cluster.members[0]
          this.renderSinglePin(only)
          return
        }
        this.renderSummaryPin(cluster)
      })
    })
  }

  private buildGlobalRenderKey(): string {
    if (this.layerStates.size === 0) {
      return `layers:empty:${getLocale()}`
    }

    return Array.from(this.layerStates.entries())
      .sort(([left], [right]) => left.localeCompare(right))
      .map(([layerId, state]) => `${layerId}:${state.visible ? 'v' : 'h'}:${state.renderKey}`)
      .join('||')
      .concat(`::locale=${getLocale()}`)
  }

  private collectVisibleItems(): SharedPinRenderItem[] {
    const items: SharedPinRenderItem[] = []
    this.layerStates.forEach(state => {
      if (!state.visible) {
        return
      }
      state.items.forEach(item => items.push(item))
    })
    return items
  }

  private preparePin(item: SharedPinRenderItem): PreparedPin {
    const mountRoot = resolveMountRoot(item)
    const useFixedPosition = mountRoot !== document.body
    const pin = item.renderPin()
    pin.setAttribute('data-mockkit-shared-pin', 'true')
    pin.style.visibility = 'hidden'
    pin.style.pointerEvents = 'none'
    pin.style.position = useFixedPosition ? 'fixed' : 'absolute'
    mountRoot.appendChild(pin)

    const { top, left } = calculatePinCoordinates(item.anchorRect, pin, item.position)
    const normalizedTop = useFixedPosition ? top - window.scrollY : top
    const normalizedLeft = useFixedPosition ? left - window.scrollX : left
    const pinRect = pin.getBoundingClientRect()
    const width = pinRect.width
    const height = pinRect.height
    pin.remove()

    return {
      item,
      pin,
      mountRoot,
      useFixedPosition,
      top: normalizedTop,
      left: normalizedLeft,
      width,
      height,
      centerX: normalizedLeft + width / 2,
      centerY: normalizedTop + height / 2,
    }
  }

  private renderSinglePin(prepared: PreparedPin): void {
    prepared.pin.style.visibility = ''
    prepared.pin.style.pointerEvents = ''
    prepared.pin.style.top = `${prepared.top}px`
    prepared.pin.style.left = `${prepared.left}px`
    prepared.pin.style.position = prepared.useFixedPosition ? 'fixed' : 'absolute'
    prepared.mountRoot.appendChild(prepared.pin)

    prepared.pin.addEventListener('mouseenter', () => {
      this.showDetailPopup(prepared.item, prepared.pin)
    })
    prepared.pin.addEventListener('mouseleave', () => {
      this.scheduleHidePopup()
    })
    prepared.pin.addEventListener('focus', () => {
      this.showDetailPopup(prepared.item, prepared.pin)
    })
    prepared.pin.addEventListener('blur', () => {
      this.scheduleHidePopup()
    })
  }

  private renderSummaryPin(cluster: Cluster): void {
    const firstMember = cluster.members[0]
    if (!firstMember) {
      return
    }
    const summaryPin = this.createSummaryPinElement(cluster.members.length)
    summaryPin.style.visibility = 'hidden'
    summaryPin.style.pointerEvents = 'none'
    summaryPin.style.position = firstMember.useFixedPosition ? 'fixed' : 'absolute'
    firstMember.mountRoot.appendChild(summaryPin)
    const summaryRect = summaryPin.getBoundingClientRect()
    const centerX = average(cluster.members.map(member => member.centerX))
    const centerY = average(cluster.members.map(member => member.centerY))
    const top = centerY - summaryRect.height / 2
    const left = centerX - summaryRect.width / 2

    summaryPin.style.visibility = ''
    summaryPin.style.pointerEvents = ''
    summaryPin.style.top = `${top}px`
    summaryPin.style.left = `${left}px`

    summaryPin.addEventListener('mouseenter', () => {
      this.showSummaryPopup(summaryPin, cluster.members)
    })
    summaryPin.addEventListener('mouseleave', () => {
      this.scheduleHidePopup()
    })
    summaryPin.addEventListener('focus', () => {
      this.showSummaryPopup(summaryPin, cluster.members)
    })
    summaryPin.addEventListener('blur', () => {
      this.scheduleHidePopup()
    })
  }

  private showSummaryPopup(anchorPin: HTMLDivElement, members: PreparedPin[]): void {
    this.clearHidePopupTimer()
    this.removePopup()

    const popupContent = document.createElement('div')
    popupContent.className = 'mk-summary-pin-popup'

    const title = document.createElement('div')
    title.className = 'mk-summary-pin-popup__title'
    title.textContent = t('summary.pinsNearby', { count: members.length })
    popupContent.appendChild(title)

    const list = document.createElement('div')
    list.className = 'mk-summary-pin-popup__list'
    members.forEach(member => {
      const button = document.createElement('button')
      button.type = 'button'
      button.className = 'mk-summary-pin-popup__item'
      button.setAttribute('data-summary-kind', member.item.summary.kind)
      button.innerHTML = `
        <span class="mk-summary-pin-popup__item-marker" style="${member.item.summary.color ? `--mk-summary-item-color: ${member.item.summary.color};` : ''}"></span>
        <span class="mk-summary-pin-popup__item-kind">${t(`summary.kind.${member.item.summary.kind}`)}</span>
        <span class="mk-summary-pin-popup__item-label"></span>
      `

      const label = button.querySelector('.mk-summary-pin-popup__item-label')
      if (label) {
        label.textContent = member.item.summary.label
      }

      const openDetail = (): void => {
        this.showDetailPopup(member.item, anchorPin)
      }

      button.addEventListener('click', event => {
        event.preventDefault()
        openDetail()
      })
      button.addEventListener('focus', () => {
        openDetail()
      })
      list.appendChild(button)
    })

    popupContent.appendChild(list)
    const popup = createShadowHost(popupContent)
    popup.setAttribute('data-mockkit-inspector-ui', 'true')
    popup.setAttribute('data-mockkit-popup-kind', 'summary')
    popup.addEventListener('mouseenter', () => {
      this.clearHidePopupTimer()
    })
    popup.addEventListener('mouseleave', () => {
      this.scheduleHidePopup()
    })

    const mountRoot = members[0]?.mountRoot ?? document.body
    const useFixedPosition = members[0]?.useFixedPosition ?? false
    popup.style.position = useFixedPosition ? 'fixed' : 'absolute'
    mountRoot.appendChild(popup)
    this.positionPopup(popup, anchorPin, useFixedPosition)
    this.activePopup = popup
  }

  private showDetailPopup(item: SharedPinRenderItem, anchorPin: HTMLDivElement): void {
    this.clearHidePopupTimer()
    this.removePopup()

    const popup = item.createDetailPopup()
    if (!popup) {
      return
    }

    popup.addEventListener('mouseenter', () => {
      this.clearHidePopupTimer()
    })
    popup.addEventListener('mouseleave', () => {
      this.scheduleHidePopup()
    })

    const mountRoot = resolveMountRoot(item)
    const useFixedPosition = mountRoot !== document.body
    popup.style.position = useFixedPosition ? 'fixed' : 'absolute'
    mountRoot.appendChild(popup)
    this.positionPopup(popup, anchorPin, useFixedPosition)
    item.mountDetailPopup?.(popup)
    this.activePopup = popup
  }

  private createSummaryPinElement(count: number): HTMLDivElement {
    const pinContent = document.createElement('div')
    pinContent.className = 'mk-summary-pin'
    pinContent.textContent = count > 99 ? '99+' : String(count)
    const pin = createShadowHost(pinContent)
    pin.setAttribute('data-mockkit-shared-pin', 'true')
    pin.setAttribute('data-mockkit-inspector-ui', 'true')
    pin.setAttribute('role', 'button')
    pin.setAttribute('tabindex', '0')
    return pin
  }

  private positionPopup(popup: HTMLDivElement, pin: HTMLDivElement, useFixedPosition: boolean): void {
    const pinRect = pin.getBoundingClientRect()
    const popupRect = getPopupBounds(popup)

    if (useFixedPosition) {
      const minTop = POPUP_MARGIN_PX
      const maxTop = window.innerHeight - popupRect.height - POPUP_MARGIN_PX
      const minLeft = POPUP_MARGIN_PX
      const maxLeft = window.innerWidth - popupRect.width - POPUP_MARGIN_PX
      const preferredTop = pinRect.bottom + POPUP_MARGIN_PX
      const preferredLeft = pinRect.left
      popup.style.top = `${clamp(preferredTop, minTop, Math.max(minTop, maxTop))}px`
      popup.style.left = `${clamp(preferredLeft, minLeft, Math.max(minLeft, maxLeft))}px`
      return
    }

    const minTop = window.scrollY + POPUP_MARGIN_PX
    const maxTop = window.scrollY + window.innerHeight - popupRect.height - POPUP_MARGIN_PX
    const minLeft = window.scrollX + POPUP_MARGIN_PX
    const maxLeft = window.scrollX + window.innerWidth - popupRect.width - POPUP_MARGIN_PX

    const preferredTop = window.scrollY + pinRect.bottom + POPUP_MARGIN_PX
    const preferredLeft = window.scrollX + pinRect.left

    popup.style.top = `${clamp(preferredTop, minTop, Math.max(minTop, maxTop))}px`
    popup.style.left = `${clamp(preferredLeft, minLeft, Math.max(minLeft, maxLeft))}px`
  }

  private removeExistingPins(): void {
    document.querySelectorAll(SHARED_PIN_SELECTOR).forEach(pin => pin.remove())
  }

  private scheduleHidePopup(): void {
    if (this.isCommentPopupInputLocked()) {
      return
    }
    this.clearHidePopupTimer()
    this.hidePopupTimerId = window.setTimeout(() => {
      if (this.isCommentPopupInputLocked()) {
        return
      }
      this.removePopup()
    }, HIDE_POPUP_DELAY_MS)
  }

  private clearHidePopupTimer(): void {
    if (this.hidePopupTimerId === null) {
      return
    }
    window.clearTimeout(this.hidePopupTimerId)
    this.hidePopupTimerId = null
  }

  private removePopup(): void {
    this.clearHidePopupTimer()
    this.activePopup?.remove()
    this.activePopup = null
  }

  private isCommentPopupInputLocked(): boolean {
    const activePopup = this.activePopup
    if (!(activePopup instanceof HTMLDivElement)) {
      return false
    }
    if (activePopup.getAttribute('data-mockkit-popup-kind') !== 'comment') {
      return false
    }
    const activeElement = getDeepActiveElement()
    if (!(activeElement instanceof HTMLTextAreaElement)) {
      return false
    }
    if (!isNodeInsideHost(activeElement, activePopup)) {
      return false
    }
    return (
      activeElement.classList.contains('mk-comment-pin-popup__textarea') ||
      activeElement.classList.contains('mk-comment-pin-popup__edit-textarea')
    )
  }
}

function buildClusters(pins: PreparedPin[], threshold: number): Cluster[] {
  if (pins.length === 0) {
    return []
  }

  const adjacency = new Map<number, number[]>()
  for (let index = 0; index < pins.length; index += 1) {
    adjacency.set(index, [])
  }

  for (let left = 0; left < pins.length; left += 1) {
    for (let right = left + 1; right < pins.length; right += 1) {
      const leftPin = pins[left]
      const rightPin = pins[right]
      const distance = Math.hypot(leftPin.centerX - rightPin.centerX, leftPin.centerY - rightPin.centerY)
      if (distance > threshold) {
        continue
      }
      adjacency.get(left)?.push(right)
      adjacency.get(right)?.push(left)
    }
  }

  const visited = new Set<number>()
  const clusters: Cluster[] = []
  for (let start = 0; start < pins.length; start += 1) {
    if (visited.has(start)) {
      continue
    }

    const queue = [start]
    visited.add(start)
    const members: PreparedPin[] = []
    while (queue.length > 0) {
      const current = queue.shift()
      if (typeof current !== 'number') {
        continue
      }
      members.push(pins[current])
      const neighbors = adjacency.get(current) ?? []
      neighbors.forEach(next => {
        if (visited.has(next)) {
          return
        }
        visited.add(next)
        queue.push(next)
      })
    }
    clusters.push({ members })
  }

  return clusters
}

function average(values: number[]): number {
  if (values.length === 0) {
    return 0
  }
  const total = values.reduce((sum, value) => sum + value, 0)
  return total / values.length
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max)
}

function getPopupBounds(popup: HTMLDivElement): DOMRect {
  const fallbackRect = popup.getBoundingClientRect()
  const popupContent = popup.shadowRoot?.firstElementChild
  if (!(popupContent instanceof HTMLElement)) {
    return fallbackRect
  }

  const contentRect = popupContent.getBoundingClientRect()
  if (contentRect.width <= 0 || contentRect.height <= 0) {
    return fallbackRect
  }

  return contentRect
}

export type SharedPinLayer = {
  update: (next: SharedPinLayerUpdate) => void
  scheduleRender: () => void
  dispose: () => void
}

function getSharedPinRendererManager(): SharedPinRendererManager {
  const injectWindow = window as SharedPinRendererWindow
  if (!injectWindow.__mockkitSharedPinRendererManager__) {
    injectWindow.__mockkitSharedPinRendererManager__ = new SharedPinRendererManager()
  }

  if (!injectWindow.__mockkitSharedPinRendererLocaleHooked__) {
    onLocaleChange(() => {
      injectWindow.__mockkitSharedPinRendererManager__?.requestRender()
    })
    injectWindow.__mockkitSharedPinRendererLocaleHooked__ = true
  }

  return injectWindow.__mockkitSharedPinRendererManager__
}

const sharedPinRendererManager = getSharedPinRendererManager()

export function createSharedPinLayer(layerId: string): SharedPinLayer {
  return sharedPinRendererManager.registerLayer(layerId)
}

function resolveMountRoot(item: SharedPinRenderItem): HTMLElement {
  const mountRoot = item.getMountRoot?.()
  // We hit a layering issue where pins mounted on body stayed behind an open <dialog>.
  // If the anchor lives in an open dialog, mount pins/popups there so they render in the same top layer.
  return mountRoot ?? document.body
}
