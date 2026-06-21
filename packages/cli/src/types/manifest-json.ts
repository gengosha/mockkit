export interface ManifestJson {
  name: string
  sitemap: SiteMapItem[]
  settings: Settings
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

interface Settings {
  path: PathSettings
}

interface PathSettings {
  normalizeTrailingSlash: 'append' | 'remove' | 'preserve'
}
