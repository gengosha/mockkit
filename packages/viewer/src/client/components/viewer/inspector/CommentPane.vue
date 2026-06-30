<template>
  <div class="space-y-4">
    <div class="space-y-2 border-t border-mist-700 pt-4">
      <p class="text-sm font-medium text-mist-300">{{ t('inspector.comments') }}</p>
      <CheckBox v-model="showResolvedComments">
        {{ t('inspector.showResolvedComments') }}
      </CheckBox>
      <CheckBox v-model="showPastVersionComments">
        {{ t('inspector.showPastVersionComments') }}
      </CheckBox>
    </div>
    <div class="space-y-3">
      <div v-if="filteredComments.length === 0" class="rounded bg-mist-700/60 p-3 text-sm text-mist-300">
        {{ t('inspector.noComments') }}
      </div>
      <div v-else class="space-y-2">
        <article
          v-for="comment in filteredComments"
          :key="comment.id"
          class="cursor-pointer rounded border border-mist-600 bg-mist-700/60 p-3 text-sm hover:bg-mist-700/80 focus-visible:ring-2 focus-visible:ring-sky-500 focus-visible:outline-none"
          role="button"
          tabindex="0"
          @click="emit('comment-select', comment.id)"
          @keydown.enter.prevent="emit('comment-select', comment.id)"
          @keydown.space.prevent="emit('comment-select', comment.id)"
          :style="{
            borderLeftWidth: comment.isPastVersion ? '2px' : undefined,
            borderLeftColor: comment.isPastVersion ? 'oklch(83.9% 0.164 84.429deg)' : undefined,
          }"
        >
          <div class="mb-2 flex items-center justify-between gap-2">
            <div class="flex min-w-0 items-center gap-2">
              <div
                class="inline-flex h-6 w-6 shrink-0 items-center justify-center overflow-hidden rounded-full bg-mist-600 text-mist-100"
              >
                <img
                  v-if="comment.avatarUrl"
                  :src="comment.avatarUrl"
                  :alt="comment.name"
                  class="h-full w-full object-cover"
                />
                <i v-else class="bi bi-person-fill text-xs" aria-hidden="true"></i>
              </div>
              <p class="truncate font-medium text-white">{{ comment.name }}</p>
            </div>
            <span
              v-if="comment.isResolved"
              class="rounded bg-mist-600 px-2 py-0.5 text-[10px] font-semibold tracking-wide text-mist-200"
            >
              {{ t('inspector.resolved') }}
            </span>
          </div>
          <p class="wrap-break-word whitespace-pre-wrap text-mist-100">{{ comment.content }}</p>
          <p class="mt-2 text-xs text-mist-300">
            {{ formatTimestamp(comment.createdAt) }}
          </p>
        </article>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import type { CommentPinPayload } from '../../../../types/comment-pin-payload'
import CheckBox from '../../common/CheckBox.vue'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'

const props = defineProps<{
  comments: CommentPinPayload[]
  commentVisibilityScope: {
    past: boolean
    resolved: boolean
  }
}>()
const emit = defineEmits<{
  'comment-select': [commentId: string]
  'comment-visibility-scope-change': [scope: { past: boolean; resolved: boolean }]
}>()

const { t } = useI18n()
const showResolvedComments = computed({
  get: () => props.commentVisibilityScope.resolved,
  set: (visible: boolean) => {
    emit('comment-visibility-scope-change', {
      ...props.commentVisibilityScope,
      resolved: visible,
    })
  },
})
const showPastVersionComments = computed({
  get: () => props.commentVisibilityScope.past,
  set: (visible: boolean) => {
    emit('comment-visibility-scope-change', {
      ...props.commentVisibilityScope,
      past: visible,
    })
  },
})

const filteredComments = computed(() => {
  return props.comments.filter(comment => {
    if (!showResolvedComments.value && comment.isResolved) {
      return false
    }
    if (!showPastVersionComments.value && comment.isPastVersion) {
      return false
    }
    return true
  })
})

function formatTimestamp(isoTimestamp: string): string {
  const timestamp = Date.parse(isoTimestamp)
  if (Number.isNaN(timestamp)) {
    return isoTimestamp
  }
  return new Intl.DateTimeFormat(undefined, {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(timestamp))
}
</script>
