import { getCssSelector } from 'css-selector-generator'

type ResolvedAnchor = {
  anchor: Element
  isSelectorFallback: boolean
}

function querySelectorSafely(selector: string): Element | null {
  try {
    return document.querySelector(selector)
  } catch {
    return null
  }
}

export function resolveAnchorBySelector(selector: string): ResolvedAnchor | null {
  const exact = querySelectorSafely(selector)
  if (exact) {
    return { anchor: exact, isSelectorFallback: false }
  }

  const segments = selector
    .split('>')
    .map(segment => segment.trim())
    .filter(Boolean)
  if (segments.length <= 1) {
    return null
  }

  for (let end = segments.length - 1; end >= 1; end -= 1) {
    const reducedSelector = segments.slice(0, end).join(' > ')
    const reduced = querySelectorSafely(reducedSelector)
    if (reduced) {
      return { anchor: reduced, isSelectorFallback: true }
    }
  }

  return null
}

export function buildAnchorSelector(element: Element): string {
  try {
    return getCssSelector(element, {
      root: document.documentElement,
      includeTag: true,
      selectors: ['id', 'class', 'tag', 'attribute', 'nthchild', 'nthoftype'],
    })
  } catch {
    return element.tagName.toLowerCase()
  }
}
