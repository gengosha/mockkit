<template>
  <Teleport to="body">
    <div
      ref="containerElement"
      class="fixed z-30 h-[40px] min-w-[400px] rounded-xl bg-mist-800 px-2 text-white shadow-sm shadow-black/25 select-none"
      :class="isDragging ? 'cursor-grabbing' : 'cursor-grab'"
      :style="containerStyle"
      @pointerdown="handlePointerDown"
    >
      <slot />
    </div>
  </Teleport>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'

type ActionBarPosition = {
  xRatio: number
  yRatio: number
}

const props = defineProps<{
  xRatio: number
  yRatio: number
}>()

const emit = defineEmits<{
  positionCommit: [position: ActionBarPosition]
}>()

const containerElement = ref<HTMLDivElement | null>(null)
const isDragging = ref(false)
const localPosition = ref<ActionBarPosition>({
  xRatio: clampRatio(props.xRatio),
  yRatio: clampRatio(props.yRatio),
})
let activePointerId: number | null = null
let dragOffsetPx: { x: number; y: number } | null = null

const containerStyle = computed(() => ({
  left: `${localPosition.value.xRatio * 100}%`,
  top: `${localPosition.value.yRatio * 100}%`,
  transform: 'translate(-50%, -50%)',
}))

watch(
  () => [props.xRatio, props.yRatio],
  ([nextXRatio, nextYRatio]) => {
    if (isDragging.value) {
      return
    }

    localPosition.value = clampPosition({
      xRatio: clampRatio(nextXRatio),
      yRatio: clampRatio(nextYRatio),
    })
  },
)

function clampRatio(value: number): number {
  if (!Number.isFinite(value)) {
    return 0.5
  }

  return Math.max(Math.min(value, 1), 0)
}

function clampPosition(position: ActionBarPosition): ActionBarPosition {
  const normalizedPosition = {
    xRatio: clampRatio(position.xRatio),
    yRatio: clampRatio(position.yRatio),
  }
  const element = containerElement.value
  if (!element) {
    return normalizedPosition
  }

  const rect = element.getBoundingClientRect()
  const viewportWidth = Math.max(window.innerWidth, 1)
  const viewportHeight = Math.max(window.innerHeight, 1)
  const halfWidthRatio = rect.width / (2 * viewportWidth)
  const halfHeightRatio = rect.height / (2 * viewportHeight)
  const minX = Math.min(Math.max(halfWidthRatio, 0), 0.5)
  const maxX = Math.max(1 - minX, minX)
  const minY = Math.min(Math.max(halfHeightRatio, 0), 0.5)
  const maxY = Math.max(1 - minY, minY)

  return {
    xRatio: Math.max(Math.min(normalizedPosition.xRatio, maxX), minX),
    yRatio: Math.max(Math.min(normalizedPosition.yRatio, maxY), minY),
  }
}

function isInteractiveTarget(target: EventTarget | null): boolean {
  if (!(target instanceof Element)) {
    return false
  }

  return !!target.closest(
    'button, input, select, textarea, a, [role="button"], [role="combobox"], [role="listbox"], [role="option"], [data-action-bar-no-drag="true"]',
  )
}

function isSamePosition(left: ActionBarPosition, right: ActionBarPosition): boolean {
  const epsilon = 0.000001
  return Math.abs(left.xRatio - right.xRatio) <= epsilon && Math.abs(left.yRatio - right.yRatio) <= epsilon
}

function commitIfChanged(previousPosition: ActionBarPosition): void {
  const clampedPosition = clampPosition(localPosition.value)
  localPosition.value = clampedPosition
  if (isSamePosition(previousPosition, clampedPosition)) {
    return
  }
  emit('positionCommit', clampedPosition)
}

function handlePointerDown(event: PointerEvent): void {
  if (event.button !== 0 || !event.isPrimary || isInteractiveTarget(event.target)) {
    return
  }

  const element = containerElement.value
  if (!element) {
    return
  }

  const rect = element.getBoundingClientRect()
  const centerX = rect.left + rect.width / 2
  const centerY = rect.top + rect.height / 2

  activePointerId = event.pointerId
  dragOffsetPx = {
    x: event.clientX - centerX,
    y: event.clientY - centerY,
  }
  isDragging.value = true
  element.setPointerCapture(event.pointerId)
  event.preventDefault()
}

function handlePointerMove(event: PointerEvent): void {
  if (!isDragging.value || activePointerId === null || event.pointerId !== activePointerId) {
    return
  }

  const viewportWidth = Math.max(window.innerWidth, 1)
  const viewportHeight = Math.max(window.innerHeight, 1)
  const offsetX = dragOffsetPx?.x ?? 0
  const offsetY = dragOffsetPx?.y ?? 0
  localPosition.value = clampPosition({
    xRatio: (event.clientX - offsetX) / viewportWidth,
    yRatio: (event.clientY - offsetY) / viewportHeight,
  })
}

function finishDragging(event: PointerEvent): void {
  if (!isDragging.value || activePointerId === null || event.pointerId !== activePointerId) {
    return
  }

  const previousPosition = {
    xRatio: clampRatio(props.xRatio),
    yRatio: clampRatio(props.yRatio),
  }
  const element = containerElement.value
  if (element?.hasPointerCapture(event.pointerId)) {
    element.releasePointerCapture(event.pointerId)
  }
  activePointerId = null
  dragOffsetPx = null
  isDragging.value = false
  commitIfChanged(previousPosition)
}

function handleResize(): void {
  if (isDragging.value) {
    return
  }

  const previousPosition = { ...localPosition.value }
  commitIfChanged(previousPosition)
}

onMounted(() => {
  window.addEventListener('pointermove', handlePointerMove)
  window.addEventListener('pointerup', finishDragging)
  window.addEventListener('pointercancel', finishDragging)
  window.addEventListener('resize', handleResize)
  handleResize()
})

onBeforeUnmount(() => {
  window.removeEventListener('pointermove', handlePointerMove)
  window.removeEventListener('pointerup', finishDragging)
  window.removeEventListener('pointercancel', finishDragging)
  window.removeEventListener('resize', handleResize)
  dragOffsetPx = null
})
</script>
