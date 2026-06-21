import type { Ref } from 'vue'
import { onBeforeUnmount, onMounted } from 'vue'

const INJECTED_SCRIPT_ID = 'mockkit-injected-script'

export const useScriptInjection = (iframeRef: Ref<HTMLIFrameElement | null>, scriptPath = '/inject.js') => {
  function injectScript() {
    const iframe = iframeRef.value
    if (!iframe) {
      return
    }

    const iframeDocument = iframe.contentDocument ?? iframe.contentWindow?.document
    if (!iframeDocument?.head) {
      return
    }

    if (iframeDocument.getElementById(INJECTED_SCRIPT_ID)) {
      return
    }

    const scriptElement = iframeDocument.createElement('script')
    scriptElement.id = INJECTED_SCRIPT_ID
    scriptElement.src = scriptPath
    iframeDocument.head.appendChild(scriptElement)
  }

  function handleLoad() {
    injectScript()
  }

  onMounted(() => {
    const iframe = iframeRef.value
    if (!iframe) {
      return
    }
    iframe.addEventListener('load', handleLoad)
  })

  onBeforeUnmount(() => {
    iframeRef.value?.removeEventListener('load', handleLoad)
  })
}
