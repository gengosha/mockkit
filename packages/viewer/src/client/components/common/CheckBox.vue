<template>
  <label class="flex cursor-pointer items-center gap-2 text-sm text-mist-200">
    <input
      v-bind="attrs"
      type="checkbox"
      :checked="modelValue"
      class="checkbox-control h-4 w-4 rounded border-mist-500 bg-mist-700"
      @change="onChange"
    />
    <span class="select-none"><slot /></span>
  </label>
</template>

<script setup lang="ts">
import { useAttrs } from 'vue'

defineOptions({
  inheritAttrs: false,
})

defineProps<{
  modelValue: boolean
}>()

const emit = defineEmits<{
  'update:modelValue': [value: boolean]
  change: [value: boolean]
}>()

const attrs = useAttrs()

function onChange(event: Event) {
  const nextValue = (event.target as HTMLInputElement).checked
  emit('update:modelValue', nextValue)
  emit('change', nextValue)
}
</script>

<style scoped lang="sass">
.checkbox-control
  -webkit-appearance: none
  appearance: none
  background-position: center
  background-repeat: no-repeat
  background-size: 0.65rem 0.65rem
  transition: background-color 120ms ease, border-color 120ms ease

.checkbox-control:checked
  border-color: rgb(99 102 241)
  background-color: rgb(99 102 241)
  background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 14 14'%3E%3Cpath fill='none' stroke='white' stroke-linecap='round' stroke-linejoin='round' stroke-width='2' d='M2.5 7.5 5.5 10.5 11.5 4.5'/%3E%3C/svg%3E")
</style>
