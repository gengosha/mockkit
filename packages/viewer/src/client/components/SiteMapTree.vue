<template>
  <ul>
    <li
      v-for="(item, index) in items"
      :key="`${nodeKeyPrefix}${index}:${item.type}:${item.name}`"
      :class="{ 'mb-2': item.type === 'group' }"
    >
      <template v-if="item.type === 'group'">
        <div class="group relative">
          <button
            type="button"
            class="flex w-full min-w-0 items-center text-left font-bold group-focus-within:pr-10 group-hover:pr-10 group-hover:text-mist-200"
            @click="toggleGroup(index)"
          >
            <span class="inline-flex h-3 w-3 items-center justify-center">
              <svg
                viewBox="0 0 20 20"
                fill="currentColor"
                class="h-4 w-4 transition-transform duration-150"
                :style="{ transform: `scaleX(-1) rotate(${isGroupOpen(index) ? -90 : 0}deg)` }"
              >
                <path
                  fill-rule="evenodd"
                  d="M12.78 4.47a.75.75 0 0 1 0 1.06L8.31 10l4.47 4.47a.75.75 0 0 1-1.06 1.06l-5-5a.75.75 0 0 1 0-1.06l5-5a.75.75 0 0 1 1.06 0Z"
                  clip-rule="evenodd"
                />
              </svg>
            </span>
            <Tippy :content="item.name" placement="right" theme="site-map-name" :offset="[0, 34]">
              <span class="block min-w-0 flex-1 truncate">
                {{ item.name }}
              </span>
            </Tippy>
          </button>
          <div
            class="pointer-events-none absolute top-1/2 right-1 -translate-y-1/2 opacity-0 transition-opacity group-focus-within:pointer-events-auto group-focus-within:opacity-100 group-hover:pointer-events-auto group-hover:opacity-100"
          >
            <TreeItemActionMenu :menu-label="t('explorer.treeItemOptions')" :menu-items="createGroupMenuItems()" />
          </div>
        </div>
        <div v-if="isGroupOpen(index)" class="ml-2 border-l border-mist-600 pl-1">
          <SiteMapTree
            :ref="element => setChildTreeRef(index, element)"
            :items="item.content"
            :node-key-prefix="`${nodeKeyPrefix}${index}.`"
            :selected-path="selectedPath"
            @self-navigate="emit('selfNavigate', $event)"
          />
        </div>
      </template>
      <template v-else>
        <div class="group relative">
          <button
            :ref="element => setPageButtonRef(index, element)"
            type="button"
            class="block w-full min-w-0 rounded-md px-2 py-1 text-left group-focus-within:pr-10 group-hover:pr-10"
            :class="
              item.path === selectedPath
                ? 'bg-mist-700 text-white ring-1 ring-mist-500'
                : 'text-mist-200 group-hover:bg-mist-700 group-hover:text-white'
            "
            @click="goToPage(item.path)"
          >
            <Tippy :content="item.name" placement="right" theme="site-map-name" :offset="[0, 34]">
              <span class="block min-w-0 truncate">
                {{ item.name }}
              </span>
            </Tippy>
          </button>
          <div
            class="pointer-events-none absolute top-1/2 right-1 -translate-y-1/2 opacity-0 transition-opacity group-focus-within:pointer-events-auto group-focus-within:opacity-100 group-hover:pointer-events-auto group-hover:opacity-100"
          >
            <TreeItemActionMenu
              :menu-label="t('explorer.treeItemOptions')"
              :menu-items="createPageMenuItems(item.name, item.path)"
            />
          </div>
        </div>
      </template>
    </li>
  </ul>
</template>

<script setup lang="ts">
import { Tippy } from 'vue-tippy'
import 'tippy.js/dist/tippy.css'
import { nextTick, ref, toRefs } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRouter } from 'vue-router'
import TreeItemActionMenu from './viewer/explorer/TreeItemActionMenu.vue'
import type { SiteMapItem } from '../interfaces/Manifest'
import { copyTextToClipboard } from '../lib/clipboard.js'

const props = withDefaults(
  defineProps<{
    items: SiteMapItem[]
    nodeKeyPrefix?: string
    selectedPath?: string | null
  }>(),
  {
    nodeKeyPrefix: '',
  },
)
const { items, nodeKeyPrefix, selectedPath } = toRefs(props)

const emit = defineEmits<{
  selfNavigate: [path: string]
}>()

const router = useRouter()
const { t } = useI18n()
const collapsedGroupIndexes = ref(new Set<number>())
const childTreeRefs = ref(new Map<number, SiteMapTreeExposed>())
const pageButtonRefs = ref(new Map<number, HTMLButtonElement>())

type TreeItemMenuAction = {
  key: string
  label: string
  onSelect: () => void | Promise<void>
}

const isGroupOpen = (index: number) => !collapsedGroupIndexes.value.has(index)

const toggleGroup = (index: number) => {
  if (collapsedGroupIndexes.value.has(index)) {
    collapsedGroupIndexes.value.delete(index)
    return
  }

  collapsedGroupIndexes.value.add(index)
}

const goToPage = (path: string) => {
  emit('selfNavigate', path)
  const normalizedPath = path.replace(/^\/+/, '')
  const currentHash = typeof window !== 'undefined' ? window.location.hash : ''
  const destinationPath = normalizedPath ? `/~/${normalizedPath}` : '/~/'
  router.push(`${destinationPath}${currentHash}`)
}

type SiteMapTreeExposed = {
  revealPath: (path: string) => Promise<boolean>
}

function setChildTreeRef(index: number, element: unknown) {
  if (element && typeof element === 'object' && 'revealPath' in element) {
    childTreeRefs.value.set(index, element as SiteMapTreeExposed)
    return
  }
  childTreeRefs.value.delete(index)
}

function setPageButtonRef(index: number, element: unknown) {
  if (element instanceof HTMLButtonElement) {
    pageButtonRefs.value.set(index, element)
    return
  }
  pageButtonRefs.value.delete(index)
}

function normalizePath(path: string) {
  return path.replace(/^\/+/, '')
}

function buildPagePath(path: string) {
  const normalizedPath = normalizePath(path)
  return normalizedPath ? `/~/${normalizedPath}` : '/~/'
}

function buildPageUrl(path: string) {
  if (typeof window === 'undefined') {
    return buildPagePath(path)
  }
  return `${window.location.origin}${buildPagePath(path)}${window.location.hash}`
}

function createGroupMenuItems(): TreeItemMenuAction[] {
  return []
}

function createPageMenuItems(name: string, path: string): TreeItemMenuAction[] {
  return [
    {
      key: 'copy-page-name',
      label: t('explorer.copyPageName'),
      onSelect: () => copyTextToClipboard(name),
    },
    {
      key: 'copy-page-link',
      label: t('explorer.copyPageLink'),
      onSelect: () => copyTextToClipboard(buildPageUrl(path)),
    },
    {
      key: 'copy-page-link-markdown',
      label: t('explorer.copyPageLinkAsMarkdown'),
      onSelect: () => copyTextToClipboard(`[${name}](${buildPageUrl(path)})`),
    },
  ]
}

function pathEquals(leftPath: string, rightPath: string) {
  return normalizePath(leftPath) === normalizePath(rightPath)
}

function containsPath(items: SiteMapItem[], selectedPath: string): boolean {
  for (const item of items) {
    if (item.type === 'page' && pathEquals(item.path, selectedPath)) {
      return true
    }
    if (item.type === 'group' && containsPath(item.content, selectedPath)) {
      return true
    }
  }

  return false
}

async function revealPath(path: string): Promise<boolean> {
  for (const [index, item] of props.items.entries()) {
    if (item.type === 'page') {
      if (!pathEquals(item.path, path)) {
        continue
      }
      await nextTick()
      pageButtonRefs.value.get(index)?.scrollIntoView({ block: 'center' })
      return true
    }

    if (!containsPath(item.content, path)) {
      continue
    }

    collapsedGroupIndexes.value.delete(index)
    await nextTick()
    const childTree = childTreeRefs.value.get(index)
    return childTree ? childTree.revealPath(path) : false
  }

  return false
}

defineExpose<SiteMapTreeExposed>({
  revealPath,
})
</script>

<style lang="sass">
.tippy-box[data-theme~='site-map-name']
  background-color: var(--color-mist-800)
  font-size: var(--text-sm)
  line-height: var(--text-sm--line-height)

.tippy-box[data-theme~='site-map-name'][data-placement^='top'] > .tippy-arrow::before
  border-top-color: var(--color-mist-800)

.tippy-box[data-theme~='site-map-name'][data-placement^='bottom'] > .tippy-arrow::before
  border-bottom-color: var(--color-mist-800)

.tippy-box[data-theme~='site-map-name'][data-placement^='left'] > .tippy-arrow::before
  border-left-color: var(--color-mist-800)

.tippy-box[data-theme~='site-map-name'][data-placement^='right'] > .tippy-arrow::before
  border-right-color: var(--color-mist-800)
</style>
