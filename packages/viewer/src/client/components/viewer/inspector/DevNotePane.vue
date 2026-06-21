<template>
  <div class="space-y-3 border-t border-mist-700 pt-4">
    <p class="text-sm font-medium text-mist-300">{{ t('inspector.devNotes') }}</p>
    <div v-if="devNotes.length === 0" class="rounded bg-mist-700/60 p-3 text-sm text-mist-300">
      {{ t('inspector.noDevNotes') }}
    </div>
    <div v-else class="space-y-2">
      <article
        v-for="note in devNotes"
        :key="note.id"
        class="cursor-pointer rounded border border-mist-600 bg-mist-700/60 p-3 text-sm hover:bg-mist-700/80 focus-visible:ring-2 focus-visible:ring-sky-500 focus-visible:outline-none"
        role="button"
        tabindex="0"
        @click="emit('dev-note-select', note.id)"
        @keydown.enter.prevent="emit('dev-note-select', note.id)"
        @keydown.space.prevent="emit('dev-note-select', note.id)"
      >
        <div :class="['flex items-center gap-2', { 'mb-2': note.content }]">
          <div
            class="inline-flex h-6 w-6 shrink-0 items-center justify-center overflow-hidden rounded-full bg-mist-600 text-mist-100"
          >
            <i class="bi bi-journal-text text-xs" aria-hidden="true"></i>
          </div>
          <p class="truncate font-medium text-white">{{ note.label }}</p>
        </div>
        <p class="wrap-break-word whitespace-pre-wrap text-mist-100" v-if="note.content">{{ note.content }}</p>
      </article>
    </div>
  </div>
</template>

<script setup lang="ts">
import type { DevNotePinPayload } from '../../../../types/dev-note-pin-payload'
import { useI18n } from 'vue-i18n'

defineProps<{
  devNotes: DevNotePinPayload[]
}>()

const emit = defineEmits<{
  'dev-note-select': [noteId: string]
}>()

const { t } = useI18n()
</script>
