<template>
  <div class="space-y-2 border-t border-mist-700 pt-4">
    <p class="text-sm font-medium text-mist-300">{{ t('inspector.path') }}</p>
    <div class="text-sm break-all text-mist-400">{{ originalPath }}</div>
  </div>
</template>

<script setup lang="ts">
import { useI18n } from 'vue-i18n'

defineProps<{
  originalPath: string
}>()

const { t } = useI18n()
</script>
