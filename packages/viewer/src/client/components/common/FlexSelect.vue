<template>
  <div class="relative inline-flex items-center" :style="{ width: `${selectWidthPx}px` }">
    <select
      ref="selectRef"
      v-bind="attrs"
      :value="modelValue"
      class="h-9 w-full appearance-none rounded border border-mist-600 bg-mist-700 pr-7 pl-2 text-sm text-white"
      @change="onChange"
    >
      <slot />
    </select>
    <span ref="measureRef" aria-hidden="true" class="invisible absolute top-0 left-0 text-sm whitespace-pre">
      {{ selectedText }}
    </span>
    <i class="bi bi-chevron-down pointer-events-none absolute top-1/2 right-2 -translate-y-1/2 text-sm text-mist-300" />
  </div>
</template>

<script setup lang="ts">
import { nextTick, onBeforeUnmount, onMounted, ref, useAttrs, watch } from 'vue'

defineOptions({
  inheritAttrs: false,
})

const props = withDefaults(
  defineProps<{
    modelValue: string
    extraWidthPx?: number
  }>(),
  {
    extraWidthPx: 28,
  },
)

const emit = defineEmits<{
  'update:modelValue': [value: string]
  change: [value: string]
}>()

const attrs = useAttrs()
const selectRef = ref<HTMLSelectElement | null>(null)
const measureRef = ref<HTMLSpanElement | null>(null)
const selectedText = ref('')
const selectWidthPx = ref(props.extraWidthPx)

let observer: MutationObserver | null = null

function syncSelectedText() {
  const selectElement = selectRef.value
  if (!selectElement) {
    return
  }

  const selectedOption = selectElement.selectedOptions?.[0] ?? selectElement.options[selectElement.selectedIndex]
  selectedText.value = selectedOption?.text ?? ''
}

function syncSelectWidth() {
  const measureElement = measureRef.value
  if (!measureElement) {
    return
  }
  selectWidthPx.value = Math.ceil(measureElement.offsetWidth + props.extraWidthPx)
}

function syncLayout() {
  syncSelectedText()
  nextTick(syncSelectWidth)
}

function onChange(event: Event) {
  const nextValue = (event.target as HTMLSelectElement).value
  emit('update:modelValue', nextValue)
  emit('change', nextValue)
}

watch(() => props.modelValue, syncLayout)

onMounted(() => {
  syncLayout()
  if (!selectRef.value) {
    return
  }

  observer = new MutationObserver(syncLayout)
  observer.observe(selectRef.value, {
    childList: true,
    subtree: true,
    characterData: true,
  })
})

onBeforeUnmount(() => {
  observer?.disconnect()
  observer = null
})
</script>
