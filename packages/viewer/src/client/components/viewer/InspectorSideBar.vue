<template>
  <div class="h-full w-64 overflow-y-auto bg-mist-800 p-4 text-white">
    <div class="mb-4 flex items-center justify-end">
      <SideBarCollapseButton icon-class="bi bi-layout-sidebar-reverse" @click="emit('collapse')" />
    </div>
    <div class="mt-4 space-y-4">
      <PageInfoPane :original-path="originalPath" />
      <CommentPane
        v-if="canUseCommentFunctionality"
        :comments="comments"
        :comment-visibility-scope="commentVisibilityScope"
        @comment-select="emit('comment-select', $event)"
        @comment-visibility-scope-change="emit('comment-visibility-scope-change', $event)"
      />
      <DevNotePane :dev-notes="devNotes" @dev-note-select="emit('dev-note-select', $event)" />
    </div>
  </div>
</template>

<script setup lang="ts">
import type { CommentPinPayload } from '../../../types/comment-pin-payload'
import type { DevNotePinPayload } from '../../../types/dev-note-pin-payload'
import CommentPane from './inspector/CommentPane.vue'
import DevNotePane from './inspector/DevNotePane.vue'
import PageInfoPane from './inspector/PageInfoPane.vue'
import SideBarCollapseButton from './SideBarCollapseButton.vue'

defineProps<{
  originalPath: string
  comments: CommentPinPayload[]
  devNotes: DevNotePinPayload[]
  canUseCommentFunctionality: boolean
  commentVisibilityScope: {
    past: boolean
    resolved: boolean
  }
}>()

const emit = defineEmits<{
  collapse: []
  'comment-select': [commentId: string]
  'comment-visibility-scope-change': [scope: { past: boolean; resolved: boolean }]
  'dev-note-select': [noteId: string]
}>()
</script>
