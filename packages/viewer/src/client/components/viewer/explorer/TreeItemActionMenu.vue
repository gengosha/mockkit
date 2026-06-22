<template>
  <div @click.stop>
    <button
      ref="triggerButtonRef"
      type="button"
      :title="menuLabel"
      :aria-label="menuLabel"
      aria-haspopup="menu"
      :aria-expanded="isMenuOpen"
      class="inline-flex h-8 w-8 items-center justify-center rounded bg-transparent text-mist-300 transition-colors hover:text-white focus-visible:outline-none"
      @click.stop="onTriggerClick"
    >
      <i class="bi bi-three-dots text-base leading-none" aria-hidden="true"></i>
    </button>
    <Teleport to="body">
      <div
        v-if="isMenuOpen"
        ref="panelRef"
        class="fixed z-70 w-52 rounded border border-mist-600 bg-mist-700 p-1 text-sm shadow-lg"
        :style="panelStyle"
        @click.stop
      >
        <button
          v-for="item in menuItems"
          :key="item.key"
          type="button"
          :disabled="item.disabled"
          class="flex w-full items-center rounded px-2 py-1 text-left transition-colors"
          :class="item.disabled ? 'cursor-not-allowed text-mist-400 opacity-60' : 'text-mist-100 hover:bg-mist-600'"
          @click="onSelectItem(item)"
        >
          {{ item.label }}
        </button>
      </div>
    </Teleport>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref } from 'vue'

type TreeItemActionMenuItem = {
  key: string
  label: string
  onSelect: () => void | Promise<void>
  disabled?: boolean
}

defineProps<{
  menuLabel: string
  menuItems: TreeItemActionMenuItem[]
}>()

const triggerButtonRef = ref<HTMLButtonElement | null>(null)
const panelRef = ref<HTMLDivElement | null>(null)
const isMenuOpen = ref(false)
const panelPosition = ref({ top: 8, left: 8 })
const lockedScrollElement = ref<HTMLElement | null>(null)
const previousOverflowY = ref('')

const panelStyle = computed(() => ({
  top: `${panelPosition.value.top}px`,
  left: `${panelPosition.value.left}px`,
}))

function updatePanelPosition() {
  const button = triggerButtonRef.value
  const panel = panelRef.value
  if (!button) {
    return
  }

  const rect = button.getBoundingClientRect()
  const panelHeight = panel?.getBoundingClientRect().height ?? 0
  const panelWidth = panel?.getBoundingClientRect().width ?? 0
  const viewportHeight = window.innerHeight
  const viewportWidth = window.innerWidth
  const margin = 8
  const desiredTop = rect.top + rect.height / 2 - panelHeight / 2
  const maxTop = Math.max(margin, viewportHeight - panelHeight - margin)
  const clampedTop = Math.min(maxTop, Math.max(margin, desiredTop))
  const desiredLeft = rect.right + 4
  const maxLeft = Math.max(margin, viewportWidth - panelWidth - margin)
  const clampedLeft = Math.min(maxLeft, Math.max(margin, desiredLeft))

  panelPosition.value = {
    top: clampedTop,
    left: clampedLeft,
  }
}

function onTriggerClick(event: MouseEvent) {
  const button = event.currentTarget instanceof HTMLButtonElement ? event.currentTarget : null
  if (!button) {
    return
  }

  triggerButtonRef.value = button
  if (isMenuOpen.value) {
    closeMenu()
    return
  }
  openMenu()
}

function handleViewportChange() {
  if (!isMenuOpen.value) {
    return
  }
  updatePanelPosition()
}

function lockSidebarScroll() {
  const triggerButton = triggerButtonRef.value
  if (!triggerButton) {
    return
  }
  const scrollContainer = triggerButton.closest('.overflow-y-auto')
  if (!(scrollContainer instanceof HTMLElement)) {
    return
  }
  lockedScrollElement.value = scrollContainer
  previousOverflowY.value = scrollContainer.style.overflowY
  scrollContainer.style.overflowY = 'hidden'
}

function unlockSidebarScroll() {
  const scrollContainer = lockedScrollElement.value
  if (!scrollContainer) {
    return
  }
  scrollContainer.style.overflowY = previousOverflowY.value
  lockedScrollElement.value = null
  previousOverflowY.value = ''
}

function openMenu() {
  isMenuOpen.value = true
  lockSidebarScroll()
  void nextTick(() => {
    updatePanelPosition()
  })
}

function closeMenu() {
  isMenuOpen.value = false
  unlockSidebarScroll()
}

function onDocumentPointerDown(event: Event) {
  if (!isMenuOpen.value) {
    return
  }
  const target = event.target
  if (!(target instanceof Node)) {
    return
  }
  if (triggerButtonRef.value?.contains(target) || panelRef.value?.contains(target)) {
    return
  }
  closeMenu()
}

function onDocumentKeydown(event: KeyboardEvent) {
  if (event.key !== 'Escape' || !isMenuOpen.value) {
    return
  }
  closeMenu()
}

function onWindowBlur() {
  if (!isMenuOpen.value) {
    return
  }
  if (document.activeElement instanceof HTMLIFrameElement) {
    closeMenu()
  }
}

onMounted(() => {
  window.addEventListener('resize', handleViewportChange)
  window.addEventListener('scroll', handleViewportChange, true)
  window.addEventListener('blur', onWindowBlur)
  document.addEventListener('pointerdown', onDocumentPointerDown)
  document.addEventListener('keydown', onDocumentKeydown)
})

onBeforeUnmount(() => {
  window.removeEventListener('resize', handleViewportChange)
  window.removeEventListener('scroll', handleViewportChange, true)
  window.removeEventListener('blur', onWindowBlur)
  document.removeEventListener('pointerdown', onDocumentPointerDown)
  document.removeEventListener('keydown', onDocumentKeydown)
  unlockSidebarScroll()
})

async function onSelectItem(item: TreeItemActionMenuItem) {
  if (item.disabled) {
    return
  }
  await item.onSelect()
  closeMenu()
}
</script>
