<template>
  <Popover class="relative">
    <PopoverButton
      :title="t('explorer.siteVersionOptions')"
      :aria-label="t('explorer.siteVersionOptions')"
      class="inline-flex h-8 w-8 items-center justify-center rounded text-mist-300 transition-colors hover:bg-mist-700 hover:text-white"
    >
      <i class="bi bi-three-dots text-base leading-none" aria-hidden="true"></i>
    </PopoverButton>
    <PopoverPanel
      v-slot="{ close }"
      class="absolute top-full right-0 z-50 mt-1 w-44 rounded border border-mist-600 bg-mist-700 p-1 text-sm shadow-lg focus:outline-none"
    >
      <button
        type="button"
        :disabled="!props.canDeleteCurrentVersion"
        class="flex w-full items-center rounded px-2 py-1 text-left transition-colors"
        :class="
          props.canDeleteCurrentVersion
            ? 'text-mist-100 hover:bg-mist-600'
            : 'cursor-not-allowed text-mist-400 opacity-60'
        "
        @click="onDeleteClick(close)"
      >
        {{ t('explorer.deleteCurrentVersion') }}
      </button>
    </PopoverPanel>
  </Popover>
</template>

<script setup lang="ts">
import { Popover, PopoverButton, PopoverPanel } from '@headlessui/vue'
import { useI18n } from 'vue-i18n'

const props = defineProps<{
  canDeleteCurrentVersion: boolean
}>()

const emit = defineEmits<{
  deleteCurrentVersion: []
}>()

const { t } = useI18n()

function onDeleteClick(close: () => void) {
  if (!props.canDeleteCurrentVersion) {
    return
  }
  emit('deleteCurrentVersion')
  close()
}
</script>
