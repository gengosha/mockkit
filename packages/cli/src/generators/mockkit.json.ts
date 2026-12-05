import type { Engine } from '../types/engine.js'

export interface MockkitJsonOptions {
  name: string
  build: {
    engine: Engine
    devPort: number
  }
  viewer: {
    devPort: number
  }
  path: PathSettings
  sitemap: SiteMapItem[]
}

type SiteMapItem = GroupItem | PageItem

interface GroupItem {
  type: 'group'
  name: string
  content: SiteMapItem[]
}

interface PageItem {
  type: 'page'
  name: string
  path: string
}

interface PathSettings {
  normalizeTrailingSlash: 'append' | 'remove' | 'preserve'
}

export function generateMockkitJson(options: Partial<MockkitJsonOptions>): string {
  return JSON.stringify(options, null, 2) + '\n'
}
