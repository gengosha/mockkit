<template>
  <ActionBar
    :x-ratio="props.actionBarPosition.xRatio"
    :y-ratio="props.actionBarPosition.yRatio"
    @position-commit="handleActionBarPositionCommit"
  >
    <div class="flex h-full items-center justify-between gap-4">
      <div class="flex items-center gap-1">
        <button
          type="button"
          :title="t('actionToolBar.browseMode')"
          :aria-label="t('actionToolBar.browseMode')"
          class="inline-flex h-9 w-9 items-center justify-center rounded-md text-sm transition-colors"
          :class="
            props.isInspectorMode
              ? 'bg-mist-700 text-mist-300 hover:bg-mist-700'
              : 'bg-indigo-600 text-white hover:bg-indigo-500'
          "
          @click="setInspectorMode(false)"
        >
          <i class="bi bi-cursor text-base leading-none" aria-hidden="true"></i>
        </button>
        <button
          type="button"
          :title="t('actionToolBar.inspectMode')"
          :aria-label="t('actionToolBar.inspectMode')"
          :disabled="!props.canUseCommentFunctionality"
          class="inline-flex h-9 w-9 items-center justify-center rounded-md text-sm transition-colors disabled:cursor-not-allowed disabled:opacity-40"
          :class="
            isInspectorModeActive
              ? 'bg-indigo-600 text-white hover:bg-indigo-500'
              : 'bg-mist-600 text-white hover:bg-mist-500 disabled:hover:bg-mist-600'
          "
          @click="setInspectorMode(true)"
        >
          <i class="bi bi-crosshair text-base leading-none" aria-hidden="true"></i>
        </button>
      </div>

      <div class="flex items-center gap-1">
        <Popover class="relative">
          <div class="inline-flex">
            <button
              type="button"
              :title="t('actionToolBar.noteVisibility')"
              :aria-label="t('actionToolBar.noteVisibility')"
              class="inline-flex h-9 w-9 items-center justify-center text-sm transition-colors"
              :class="[
                !props.canUseCommentFunctionality ? 'rounded-md' : 'rounded-l-md',
                props.isNoteCommentVisible
                  ? 'bg-indigo-600 text-white hover:bg-indigo-500'
                  : 'bg-mist-700 text-mist-300 hover:bg-mist-700',
              ]"
              @click="setNoteCommentVisibility(!props.isNoteCommentVisible)"
            >
              <i class="bi bi-chat-left-text text-base leading-none" aria-hidden="true"></i>
            </button>
            <PopoverButton
              v-if="props.canUseCommentFunctionality"
              :title="t('actionToolBar.commentScope')"
              :aria-label="t('actionToolBar.commentScope')"
              :disabled="!props.isNoteCommentVisible"
              class="inline-flex h-9 w-7 items-center justify-center rounded-r-md border-l border-white/20 text-sm transition-colors disabled:cursor-not-allowed disabled:opacity-40"
              :class="
                props.isNoteCommentVisible
                  ? 'bg-indigo-600 text-white hover:bg-indigo-500'
                  : 'bg-mist-700 text-mist-300 hover:bg-mist-700'
              "
            >
              <i class="bi bi-chevron-down text-xs leading-none" aria-hidden="true"></i>
            </PopoverButton>
          </div>
          <PopoverPanel
            v-slot="{ close }"
            class="absolute right-0 bottom-full z-20 mb-1 w-56 rounded border border-mist-600 bg-mist-700 p-1 text-sm shadow-lg focus:outline-none"
          >
            <!-- prettier-ignore -->
            <button
              type="button"
              class="flex w-full items-center gap-2 rounded px-2 py-1 text-left text-mist-100 hover:bg-mist-600"
              @click="toggleResolvedVisibility(); close()"
            >
              <i
                class="bi bi-check text-sm leading-none"
                :class="props.commentVisibilityScope.resolved ? 'opacity-100' : 'opacity-0'"
                aria-hidden="true"
              ></i>
              <span>{{ t('actionToolBar.resolvedCommentVisibility') }}</span>
            </button>
            <!-- prettier-ignore -->
            <button
              type="button"
              class="flex w-full items-center gap-2 rounded px-2 py-1 text-left text-mist-100 hover:bg-mist-600"
              @click="togglePastVisibility(); close()"
            >
              <i
                class="bi bi-check text-sm leading-none"
                :class="props.commentVisibilityScope.past ? 'opacity-100' : 'opacity-0'"
                aria-hidden="true"
              ></i>
              <span>{{ t('actionToolBar.pastCommentVisibility') }}</span>
            </button>
          </PopoverPanel>
        </Popover>
      </div>

      <div class="flex items-center gap-1">
        <div>
          <FlexSelect
            id="action-toolbar-virtual-device-select"
            :title="t('actionToolBar.virtualDevice')"
            :aria-label="t('actionToolBar.virtualDevice')"
            :model-value="props.virtualDevice"
            @update:model-value="onVirtualDeviceChange"
          >
            <option value="pc">PC</option>
            <option v-for="deviceName in props.virtualDeviceOptions" :key="deviceName" :value="deviceName">
              {{ deviceName }}
            </option>
          </FlexSelect>
        </div>

        <div class="flex w-28 items-center">
          <Combobox :model-value="zoomOption" @update:model-value="onZoomOptionSelect">
            <div class="relative w-full">
              <ComboboxInput
                id="action-toolbar-zoom-select"
                :display-value="formatZoomOption"
                class="h-9 w-full rounded border border-mist-600 bg-mist-700 px-2 pr-7 text-sm text-white"
                @change="onZoomOptionInput"
              />
              <ComboboxButton class="absolute inset-y-0 right-0 flex items-center px-2 text-mist-300 hover:text-white">
                <i class="bi bi-chevron-down text-sm leading-none" aria-hidden="true"></i>
              </ComboboxButton>
              <ComboboxOptions
                class="absolute bottom-full z-10 mb-1 max-h-56 w-full overflow-auto rounded border border-mist-600 bg-mist-700 py-1 text-sm shadow-lg focus:outline-none"
              >
                <ComboboxOption v-if="!props.isPcDevice" value="auto" v-slot="{ active }">
                  <li class="cursor-pointer px-2 py-1" :class="active ? 'bg-mist-600 text-white' : 'text-mist-100'">
                    <span>{{ t('actionToolBar.auto') }}</span>
                  </li>
                </ComboboxOption>
                <li v-if="!props.isPcDevice" class="px-2 py-1">
                  <hr class="border-mist-600" />
                </li>
                <ComboboxOption
                  v-for="option in zoomOptions"
                  :key="option"
                  :value="option"
                  v-slot="{ active, selected }"
                >
                  <li class="cursor-pointer px-2 py-1" :class="active ? 'bg-mist-600 text-white' : 'text-mist-100'">
                    <span :class="selected ? 'font-semibold' : 'font-normal'">{{ option }}%</span>
                  </li>
                </ComboboxOption>
              </ComboboxOptions>
            </div>
          </Combobox>
        </div>

        <div class="flex w-28 items-center">
          <Combobox
            :key="viewportWidthOption"
            :model-value="viewportWidthOption"
            :disabled="!props.isPcDevice"
            @update:model-value="onViewportWidthSelect"
          >
            <div class="relative w-full">
              <ComboboxInput
                id="action-toolbar-viewport-width"
                :title="t('actionToolBar.viewportWidth')"
                :aria-label="t('actionToolBar.viewportWidth')"
                :display-value="formatViewportWidthOption"
                :disabled="!props.isPcDevice"
                class="h-9 w-full rounded border border-mist-600 bg-mist-700 px-2 pr-7 text-sm text-white disabled:cursor-not-allowed disabled:opacity-40"
                @change="onViewportWidthInput"
              />
              <ComboboxButton
                :disabled="!props.isPcDevice"
                class="absolute inset-y-0 right-0 flex items-center px-2 text-mist-300 hover:text-white disabled:cursor-not-allowed disabled:opacity-40"
              >
                <i class="bi bi-chevron-down text-sm leading-none" aria-hidden="true"></i>
              </ComboboxButton>
              <ComboboxOptions
                class="absolute bottom-full z-10 mb-1 max-h-56 w-full overflow-auto rounded border border-mist-600 bg-mist-700 py-1 text-sm shadow-lg focus:outline-none"
              >
                <ComboboxOption
                  v-for="option in viewportWidthOptions"
                  :key="option"
                  :value="option"
                  v-slot="{ active, selected }"
                >
                  <li class="cursor-pointer px-2 py-1" :class="active ? 'bg-mist-600 text-white' : 'text-mist-100'">
                    <span :class="selected ? 'font-semibold' : 'font-normal'">{{ option }}px</span>
                  </li>
                </ComboboxOption>
              </ComboboxOptions>
            </div>
          </Combobox>
        </div>
      </div>
    </div>
  </ActionBar>
</template>

<script setup lang="ts">
import {
  Combobox,
  ComboboxButton,
  ComboboxInput,
  ComboboxOption,
  ComboboxOptions,
  Popover,
  PopoverButton,
  PopoverPanel,
} from '@headlessui/vue'
import type { ZoomOption } from '../../../types/zoom-option'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import ActionBar from './ActionBar.vue'
import FlexSelect from '../common/FlexSelect.vue'

const props = defineProps<{
  zoomOption: ZoomOption
  virtualDevice: string
  virtualDeviceOptions: string[]
  isPcDevice: boolean
  displayWidthPx: number
  isInspectorMode: boolean
  canUseCommentFunctionality: boolean
  isNoteCommentVisible: boolean
  commentVisibilityScope: {
    past: boolean
    resolved: boolean
  }
  actionBarPosition: {
    xRatio: number
    yRatio: number
  }
}>()

const emit = defineEmits<{
  zoomOptionChange: [value: ZoomOption]
  zoomAutoFitRequest: []
  virtualDeviceChange: [value: string]
  customWidthChange: [value: number]
  inspectorModeChange: [enabled: boolean]
  noteCommentVisibilityChange: [visible: boolean]
  commentVisibilityScopeChange: [scope: { past: boolean; resolved: boolean }]
  actionBarPositionCommit: [position: { xRatio: number; yRatio: number }]
}>()

const { t } = useI18n()

const zoomOptions: ZoomOption[] = ['50', '75', '100', '125', '150', '200']
const viewportWidthOptions = ['1024', '1280', '1440', '1600', '1920', '2880', '3840'] as const

const viewportWidthOption = computed(() => String(Math.round(props.displayWidthPx)))
const isInspectorModeActive = computed(() => props.canUseCommentFunctionality && props.isInspectorMode)

function formatZoomOption(value: unknown): string {
  const rawValue = String(value ?? '')
  if (rawValue.toLowerCase() === 'auto') {
    return t('actionToolBar.auto')
  }
  const normalized = normalizeZoomOption(rawValue)
  return normalized ? `${normalized}%` : rawValue
}

function normalizeZoomOption(value: string): ZoomOption | null {
  const trimmedValue = value.replace('%', '').trim()
  const numericValue = Number(trimmedValue)
  if (!Number.isFinite(numericValue) || numericValue <= 0) {
    return null
  }
  return formatZoomOptionValue(numericValue)
}

function formatZoomOptionValue(value: number): ZoomOption {
  return value.toFixed(6).replace(/\.?0+$/, '') as ZoomOption
}

function onZoomOptionSelect(nextValue: string) {
  if (nextValue.toLowerCase() === 'auto') {
    emit('zoomAutoFitRequest')
    return
  }
  const normalized = normalizeZoomOption(nextValue)
  if (!normalized) {
    return
  }
  emit('zoomOptionChange', normalized)
}

function onZoomOptionInput(event: Event) {
  const rawValue = (event.target as HTMLInputElement).value.trim()
  if (rawValue.toLowerCase() === 'auto' || rawValue === t('actionToolBar.auto')) {
    emit('zoomAutoFitRequest')
    return
  }
  const normalized = normalizeZoomOption(rawValue)
  if (!normalized) {
    return
  }
  emit('zoomOptionChange', normalized)
}

function normalizeViewportWidthOption(value: string): string | null {
  const trimmedValue = value.replace(/px/gi, '').trim()
  const numericValue = Number(trimmedValue)
  if (!Number.isFinite(numericValue) || numericValue <= 0) {
    return null
  }
  return String(Math.round(numericValue))
}

function formatViewportWidthOption(value: unknown): string {
  const normalized = normalizeViewportWidthOption(String(value ?? ''))
  return normalized ? `${normalized}px` : String(value ?? '')
}

function onViewportWidthSelect(nextValue: string) {
  const normalized = normalizeViewportWidthOption(nextValue)
  if (!normalized) {
    return
  }
  emit('customWidthChange', Number(normalized))
}

function onViewportWidthInput(event: Event) {
  const normalized = normalizeViewportWidthOption((event.target as HTMLInputElement).value)
  if (!normalized) {
    return
  }
  const nextValue = Number(normalized)
  if (!Number.isFinite(nextValue) || nextValue <= 0) {
    return
  }
  emit('customWidthChange', nextValue)
}

function onVirtualDeviceChange(selectedValue: string) {
  emit('virtualDeviceChange', selectedValue)
}

function setInspectorMode(enabled: boolean) {
  if (enabled && !props.canUseCommentFunctionality) {
    emit('inspectorModeChange', false)
    return
  }
  emit('inspectorModeChange', enabled)
}

function setNoteCommentVisibility(visible: boolean) {
  emit('noteCommentVisibilityChange', visible)
}

function setCommentVisibilityScope(scope: { past: boolean; resolved: boolean }) {
  emit('commentVisibilityScopeChange', scope)
}

function togglePastVisibility() {
  setCommentVisibilityScope({
    ...props.commentVisibilityScope,
    past: !props.commentVisibilityScope.past,
  })
}

function toggleResolvedVisibility() {
  setCommentVisibilityScope({
    ...props.commentVisibilityScope,
    resolved: !props.commentVisibilityScope.resolved,
  })
}

function handleActionBarPositionCommit(position: { xRatio: number; yRatio: number }) {
  emit('actionBarPositionCommit', position)
}
</script>
