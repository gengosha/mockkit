<template>
  <div class="relative z-30 h-full w-64 bg-mist-800 text-white">
    <div class="h-full overflow-x-visible overflow-y-auto p-4">
      <div class="mb-4 flex items-center justify-between">
        <div class="flex">
          <select
            v-if="showSiteVersionSelect"
            id="site-version-select"
            :value="siteVersion"
            class="w-20 rounded border border-mist-600 bg-mist-700 px-2 py-1 text-sm text-white"
            @change="onSiteVersionChange"
          >
            <option v-for="version in sortedSiteVersions" :key="version" :value="version">
              {{ t('explorer.siteVersionPrefix') }}{{ version }}
            </option>
          </select>
          <i
            v-if="showNotLatestWarning"
            class="bi bi-exclamation-triangle ml-2 text-lg text-yellow-400"
            :title="t('explorer.notLatestVersion')"
            aria-hidden="true"
          ></i>
        </div>
        <div class="flex items-center gap-1">
          <!-- <ActionMenu
            v-if="showSiteVersionSelect"
            :can-delete-current-version="canDeleteCurrentVersion"
            @delete-current-version="onDeleteCurrentVersion"
          /> -->
          <SideBarCollapseButton icon-class="bi bi-layout-sidebar" @click="emit('collapse')" />
        </div>
      </div>
      <h1 class="mb-2 text-lg font-bold">{{ manifest?.name }}</h1>
      <SiteMapTree
        v-if="manifest"
        ref="siteMapTreeRef"
        :items="manifest.sitemap"
        :selected-path="selectedPath"
        @self-navigate="onSiteMapSelfNavigate"
      />
    </div>
  </div>
</template>

<script setup lang="ts">
import type { Manifest } from '../../interfaces/Manifest'
import { computed, nextTick, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import SiteMapTree from '../SiteMapTree.vue'
import SideBarCollapseButton from './SideBarCollapseButton.vue'
import ActionMenu from './explorer/ActionMenu.vue'

const props = defineProps<{
  manifest: Manifest | null
  siteId: string | null
  siteVersion: number | null
  siteVersions: number[] | null
  selectedPath: string | null
}>()

const emit = defineEmits<{
  collapse: []
  siteVersionChange: [version: number]
  siteVersionDelete: [version: number]
}>()

const { t } = useI18n()
const siteMapTreeRef = ref<{ revealPath: (path: string) => Promise<boolean> } | null>(null)
const pendingSelfNavigatedPath = ref<string | null>(null)
let clearPendingSelfNavigationTimer: ReturnType<typeof setTimeout> | null = null

const sortedSiteVersions = computed(() => [...(props.siteVersions ?? [])].sort((left, right) => right - left))

const showSiteVersionSelect = computed(
  () => props.siteId !== null && props.siteVersion !== null && sortedSiteVersions.value.length > 0,
)

const showNotLatestWarning = computed(() => {
  if (!showSiteVersionSelect.value || props.siteVersion === null) {
    return false
  }

  const latestSiteVersion = sortedSiteVersions.value[0]
  return latestSiteVersion !== undefined && props.siteVersion !== latestSiteVersion
})

const canDeleteCurrentVersion = computed(() => props.siteVersion !== null && sortedSiteVersions.value.length > 1)

function onSiteVersionChange(event: Event) {
  const nextVersion = Number.parseInt((event.target as HTMLSelectElement).value, 10)
  if (Number.isNaN(nextVersion)) {
    return
  }
  emit('siteVersionChange', nextVersion)
}

function onDeleteCurrentVersion() {
  if (!canDeleteCurrentVersion.value || props.siteVersion === null) {
    return
  }
  emit('siteVersionDelete', props.siteVersion)
}

function normalizePath(path: string) {
  return path.replace(/^\/+/, '')
}

function onSiteMapSelfNavigate(path: string) {
  pendingSelfNavigatedPath.value = normalizePath(path)
  if (clearPendingSelfNavigationTimer !== null) {
    clearTimeout(clearPendingSelfNavigationTimer)
  }
  clearPendingSelfNavigationTimer = setTimeout(() => {
    pendingSelfNavigatedPath.value = null
    clearPendingSelfNavigationTimer = null
  }, 1000)
}

/**
 * When the selected item changes, reveal that item,
 * but internally triggered changes are ignored by managing with a flag.
 */
watch(
  () => props.selectedPath,
  async (selectedPath, previousPath) => {
    if (selectedPath === null || selectedPath === previousPath) {
      return
    }

    const normalizedSelectedPath = normalizePath(selectedPath)
    if (pendingSelfNavigatedPath.value === normalizedSelectedPath) {
      pendingSelfNavigatedPath.value = null
      if (clearPendingSelfNavigationTimer !== null) {
        clearTimeout(clearPendingSelfNavigationTimer)
        clearPendingSelfNavigationTimer = null
      }
      return
    }
    pendingSelfNavigatedPath.value = null

    await nextTick()
    await siteMapTreeRef.value?.revealPath(selectedPath)
  },
  { flush: 'post' },
)
</script>
