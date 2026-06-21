<template>
  <button
    type="button"
    :title="t('sideBar.collapse')"
    :aria-label="t('sideBar.collapse')"
    class="inline-flex h-8 w-8 items-center justify-center rounded p-0 text-mist-200 hover:bg-mist-700 hover:text-white"
    @click="emit('click')"
  >
    <i :class="[iconClass, 'text-lg leading-none']" aria-hidden="true"></i>
  </button>
</template>

<script setup lang="ts">
import { useI18n } from 'vue-i18n'

defineProps<{
  iconClass: string
}>()

const emit = defineEmits<{
  click: []
}>()

const { t } = useI18n()
</script>
