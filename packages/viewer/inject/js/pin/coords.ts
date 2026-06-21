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
  const pinRect = pin.getBoundingClientRect()
  const pinWidth = pinRect.width
  const pinHeight = pinRect.height

  let top = getVerticalCoordinate(parentTop, parentBottom, rect.height, pinHeight, position.vertical)
  let left = getHorizontalCoordinate(parentLeft, parentRight, rect.width, pinWidth, position.horizontal)

  if (position.depth === 'outside') {
    top += getOutsideVerticalOffset(pinHeight, position.vertical)
    left += getOutsideHorizontalOffset(pinWidth, position.horizontal)
  }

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

function getOutsideVerticalOffset(pinHeight: number, vertical: VerticalPosition): number {
  if (vertical === 'top') {
    return -pinHeight
  }

  if (vertical === 'bottom') {
    return pinHeight
  }

  return 0
}

function getOutsideHorizontalOffset(pinWidth: number, horizontal: HorizontalPosition): number {
  if (horizontal === 'left') {
    return -pinWidth
  }

  if (horizontal === 'right') {
    return pinWidth
  }

  return 0
}
