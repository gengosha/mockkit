type VerticalPosition = 'top' | 'middle' | 'bottom'
type HorizontalPosition = 'left' | 'center' | 'right'
type DepthPosition = 'inside' | 'boundary' | 'outside'

export type PinPosition = {
  vertical: VerticalPosition
  horizontal: HorizontalPosition
  depth: DepthPosition
}

export function parsePinPosition(note: Element): PinPosition {
  const raw = note.getAttribute('data-mk-pos') ?? ''
  const tokens = raw
    .split(/\s+/)
    .map(token => token.trim().toLowerCase())
    .filter(Boolean)

  const position: PinPosition = {
    vertical: 'top',
    horizontal: 'right',
    depth: 'boundary',
  }

  tokens.forEach(token => {
    if (token === 'top' || token === 'middle' || token === 'bottom') {
      position.vertical = token
      return
    }

    if (token === 'left' || token === 'center' || token === 'right') {
      position.horizontal = token
      return
    }

    if (token === 'inside' || token === 'boundary' || token === 'outside') {
      position.depth = token
    }
  })

  return position
}

export function calculatePinCoordinates(
  rect: DOMRect,
  pin: HTMLElement,
  position: PinPosition,
): { top: number; left: number } {
  const parentTop = rect.top
  const parentLeft = rect.left
  const parentRight = parentLeft + rect.width
  const parentBottom = parentTop + rect.height
  const { width: pinWidth, height: pinHeight } = getPinSize(pin)

  let top = getVerticalCoordinate(parentTop, parentBottom, rect.height, pinHeight, position.vertical)
  let left = getHorizontalCoordinate(parentLeft, parentRight, rect.width, pinWidth, position.horizontal)

  top += getDepthVerticalOffset(pinHeight, position.vertical, position.depth)
  left += getDepthHorizontalOffset(pinWidth, position.horizontal, position.depth)

  return { top, left }
}

function getVerticalCoordinate(
  parentTop: number,
  parentBottom: number,
  parentHeight: number,
  pinHeight: number,
  vertical: VerticalPosition,
): number {
  if (vertical === 'top') {
    return parentTop
  }

  if (vertical === 'middle') {
    return parentTop + (parentHeight - pinHeight) / 2
  }

  return parentBottom - pinHeight
}

function getHorizontalCoordinate(
  parentLeft: number,
  parentRight: number,
  parentWidth: number,
  pinWidth: number,
  horizontal: HorizontalPosition,
): number {
  if (horizontal === 'left') {
    return parentLeft
  }

  if (horizontal === 'center') {
    return parentLeft + (parentWidth - pinWidth) / 2
  }

  return parentRight - pinWidth
}

function getDepthVerticalOffset(pinHeight: number, vertical: VerticalPosition, depth: DepthPosition): number {
  const depthMultiplier = getDepthMultiplier(depth)
  if (vertical === 'top') {
    return -pinHeight * depthMultiplier
  }

  if (vertical === 'bottom') {
    return pinHeight * depthMultiplier
  }

  return 0
}

function getDepthHorizontalOffset(pinWidth: number, horizontal: HorizontalPosition, depth: DepthPosition): number {
  const depthMultiplier = getDepthMultiplier(depth)
  if (horizontal === 'left') {
    return -pinWidth * depthMultiplier
  }

  if (horizontal === 'right') {
    return pinWidth * depthMultiplier
  }

  return 0
}

function getDepthMultiplier(depth: DepthPosition): number {
  if (depth === 'inside') {
    return 0
  }
  if (depth === 'boundary') {
    return 0.5
  }
  return 1
}

function getPinSize(pin: HTMLElement): { width: number; height: number } {
  const fallbackRect = pin.getBoundingClientRect()
  const pinContent = pin.shadowRoot?.firstElementChild
  if (!(pinContent instanceof HTMLElement)) {
    return { width: fallbackRect.width, height: fallbackRect.height }
  }

  const contentRect = pinContent.getBoundingClientRect()
  if (contentRect.width <= 0 || contentRect.height <= 0) {
    return { width: fallbackRect.width, height: fallbackRect.height }
  }

  return { width: contentRect.width, height: contentRect.height }
}
