<template>
  <component :is="currentLayout">
    <router-view />
  </component>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import DefaultLayout from './layouts/default.vue'
import ViewerLayout from './layouts/viewer.vue'

const route = useRoute()

const layoutMap = {
  default: DefaultLayout,
  viewer: ViewerLayout,
}

const currentLayout = computed(() => {
  const layoutName = route.meta.layout

  if (typeof layoutName !== 'string') {
    return DefaultLayout
  }

  return layoutMap[layoutName as keyof typeof layoutMap] ?? DefaultLayout
})
</script>
