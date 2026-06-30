import bootstrapIconsCss from 'bootstrap-icons/font/bootstrap-icons.css?inline'
import tailwindPreflightCss from 'tailwindcss/preflight.css?inline'
import injectUiCss from '../../css/index.sass?inline'

const SHADOW_STYLE_MARKER_ATTR = 'data-mk-shadow-style'
const MOCKKIT_SHADOW_CSS_TEXT = `${tailwindPreflightCss}\n${injectUiCss}\n${bootstrapIconsCss}`

let sharedMockkitStyleSheet: CSSStyleSheet | null = null

export function ensureMockkitShadowRoot(host: HTMLElement): ShadowRoot {
  const existing = host.shadowRoot
  if (existing) {
    injectMockkitStyles(existing)
    return existing
  }

  const shadowRoot = host.attachShadow({ mode: 'open' })
  injectMockkitStyles(shadowRoot)
  return shadowRoot
}

export function createShadowHost(content: HTMLElement): HTMLDivElement {
  const host = document.createElement('div')
  const shadowRoot = ensureMockkitShadowRoot(host)
  shadowRoot.appendChild(content)
  return host
}

export function getDeepActiveElement(root: Document | ShadowRoot = document): Element | null {
  let active: Element | null = root.activeElement
  while (active instanceof HTMLElement && active.shadowRoot?.activeElement) {
    active = active.shadowRoot.activeElement
  }
  return active
}

export function isNodeInsideHost(node: Node, host: HTMLElement): boolean {
  if (host.contains(node)) {
    return true
  }

  const rootNode = node.getRootNode()
  if (!(rootNode instanceof ShadowRoot)) {
    return false
  }

  if (rootNode.host === host) {
    return true
  }

  return isNodeInsideHost(rootNode.host, host)
}

function canUseConstructableStylesheets(): boolean {
  if (typeof CSSStyleSheet === 'undefined') {
    return false
  }
  if (typeof ShadowRoot === 'undefined') {
    return false
  }
  return (
    'replaceSync' in CSSStyleSheet.prototype &&
    'adoptedStyleSheets' in ShadowRoot.prototype &&
    Array.isArray(document.adoptedStyleSheets)
  )
}

function getSharedMockkitStyleSheet(): CSSStyleSheet | null {
  if (!canUseConstructableStylesheets()) {
    return null
  }
  if (sharedMockkitStyleSheet) {
    return sharedMockkitStyleSheet
  }

  const styleSheet = new CSSStyleSheet()
  styleSheet.replaceSync(MOCKKIT_SHADOW_CSS_TEXT)
  sharedMockkitStyleSheet = styleSheet
  return styleSheet
}

function injectMockkitStyles(shadowRoot: ShadowRoot): void {
  const adoptedStyleSheet = getSharedMockkitStyleSheet()
  if (adoptedStyleSheet) {
    if (!shadowRoot.adoptedStyleSheets.includes(adoptedStyleSheet)) {
      shadowRoot.adoptedStyleSheets = [...shadowRoot.adoptedStyleSheets, adoptedStyleSheet]
    }
    return
  }

  const hasInlineStyle = shadowRoot.querySelector(`style[${SHADOW_STYLE_MARKER_ATTR}="true"]`)
  if (hasInlineStyle) {
    return
  }

  const styleElement = document.createElement('style')
  styleElement.setAttribute(SHADOW_STYLE_MARKER_ATTR, 'true')
  styleElement.textContent = MOCKKIT_SHADOW_CSS_TEXT
  shadowRoot.appendChild(styleElement)
}
