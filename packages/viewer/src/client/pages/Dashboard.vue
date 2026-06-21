<template>
  <main class="dashboard">
    <h1>{{ t('dashboard.title') }}</h1>
  </main>
</template>

<script setup lang="ts">
import { onMounted } from 'vue'
import { useI18n } from 'vue-i18n'

const { t } = useI18n()

onMounted(async () => {
  const response = await fetch('/mockkit-manifest.json')
  const json = await response.json()
  console.log(json)
})
</script>
