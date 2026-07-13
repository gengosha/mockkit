<template>
  <ActionBar
    :x-ratio="props.actionBarPosition.xRatio"
    :y-ratio="props.actionBarPosition.yRatio"
    @position-commit="handleActionBarPositionCommit"
  >
    <div class="flex h-full items-center justify-between gap-3 pl-2">
      <p class="truncate text-sm text-mist-100">{{ message }}</p>
      <div class="flex items-center gap-2">
        <button
          v-if="showCancelButton"
          type="button"
          class="inline-flex h-9 items-center rounded-md bg-mist-600 px-3 text-sm text-white transition-colors hover:bg-mist-500"
          @click="$emit('cancel')"
        >
          {{ cancelButtonLabelText }}
        </button>
        <button
          v-if="showConfirmButton"
          type="button"
          class="inline-flex h-9 items-center rounded-md bg-indigo-600 px-3 text-sm text-white transition-colors hover:bg-indigo-500"
          @click="$emit('confirm')"
        >
          {{ confirmButtonLabelText }}
        </button>
      </div>
    </div>
  </ActionBar>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import ActionBar from './ActionBar.vue'

const props = withDefaults(
  defineProps<{
    message: string
    showConfirmButton?: boolean
    confirmButtonLabel?: string
    showCancelButton?: boolean
    cancelButtonLabel?: string
    actionBarPosition: {
      xRatio: number
      yRatio: number
    }
  }>(),
  {
    showConfirmButton: true,
    showCancelButton: true,
  },
)

const { t } = useI18n()

const confirmButtonLabelText = computed(() => props.confirmButtonLabel ?? t('actionModalBar.confirm'))
const cancelButtonLabelText = computed(() => props.cancelButtonLabel ?? t('actionModalBar.cancel'))

const emit = defineEmits<{
  confirm: []
  cancel: []
  actionBarPositionCommit: [position: { xRatio: number; yRatio: number }]
}>()

function handleActionBarPositionCommit(position: { xRatio: number; yRatio: number }) {
  emit('actionBarPositionCommit', position)
}
</script>
