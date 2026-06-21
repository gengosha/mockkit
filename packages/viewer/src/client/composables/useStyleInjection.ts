import type { Ref } from 'vue'
import { onBeforeUnmount, onMounted } from 'vue'

const INJECTED_STYLE_ID = 'mockkit-injected-style'

export const useStyleInjection = (iframeRef: Ref<HTMLIFrameElement | null>, cssPath = '/inject.css') => {
  let cssContentCache: string | null = null
  let cssContentPromise: Promise<string> | null = null

  async function getCssContent() {
    if (cssContentCache !== null) {
      return cssContentCache
    }
    if (cssContentPromise === null) {
      cssContentPromise = fetch(cssPath).then(async response => {
        if (!response.ok) {
          throw new Error(`Failed to fetch CSS: ${response.status}`)
        }
        const css = await response.text()
        cssContentCache = css
        return css
      })
    }
    return cssContentPromise
  }

  async function injectStyle() {
    const iframe = iframeRef.value
    if (!iframe) {
      return
    }

    const iframeDocument = iframe.contentDocument ?? iframe.contentWindow?.document
    if (!iframeDocument?.head) {
      return
    }

    if (iframeDocument.getElementById(INJECTED_STYLE_ID)) {
      return
    }

    const styleElement = iframeDocument.createElement('style')
    styleElement.id = INJECTED_STYLE_ID
    styleElement.textContent = await getCssContent()
    iframeDocument.head.appendChild(styleElement)
  }

  function handleLoad() {
    void injectStyle()
  }

  onMounted(() => {
    const iframe = iframeRef.value
    if (!iframe) {
      return
    }
    iframe.addEventListener('load', handleLoad)
    void injectStyle()
  })

  onBeforeUnmount(() => {
    iframeRef.value?.removeEventListener('load', handleLoad)
  })
}
