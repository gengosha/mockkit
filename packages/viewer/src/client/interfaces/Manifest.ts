import defaultsDeep from 'lodash.defaultsdeep'

export interface Manifest {
  name: string
  sitemap: SiteMapItem[]
  settings: Settings
}

export interface ManifestInput {
  name: string
  sitemap: SiteMapItem[]
  settings?: Partial<Settings>
}

const DEFAULT_MANIFEST: Pick<Manifest, 'settings'> = {
  settings: {
    path: {
      normalizeTrailingSlash: 'preserve',
    },
  },
}

export function fillManifestDefaults(manifest: ManifestInput): Manifest {
  return defaultsDeep({}, manifest, DEFAULT_MANIFEST) as Manifest
}

export type SiteMapItem = GroupItem | PageItem

export interface GroupItem {
  type: 'group'
  name: string
  content: SiteMapItem[]
}

export interface PageItem {
  type: 'page'
  name: string
  path: string
}

interface Settings {
  path: PathSettings
}

interface PathSettings {
  normalizeTrailingSlash: 'append' | 'remove' | 'preserve'
}

export function isManifest(val: unknown): val is ManifestInput {
  return (
    typeof val === 'object' &&
    val !== null &&
    'name' in val &&
    'sitemap' in val &&
    Array.isArray(val.sitemap) &&
    val.sitemap.every(item => isSiteMapItem(item))
  )
}

function isSiteMapItem(val: unknown): val is SiteMapItem {
  return isGroupItem(val) || isPageItem(val)
}

function isGroupItem(val: unknown): val is GroupItem {
  return (
    typeof val === 'object' &&
    val !== null &&
    'type' in val &&
    'name' in val &&
    'content' in val &&
    Array.isArray(val.content) &&
    val.content.every(item => isSiteMapItem(item))
  )
}

function isPageItem(val: unknown): val is PageItem {
  return typeof val === 'object' && val !== null && 'type' in val && 'name' in val && 'path' in val
}
