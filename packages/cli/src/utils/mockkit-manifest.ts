import fs from 'node:fs'
import path from 'node:path'
import { ManifestJson } from '../types/manifest-json.js'
import { MockkitJson } from '../types/mockkit-json.js'

export function convertToManifest(mockkitJson: MockkitJson): ManifestJson {
  return {
    name: mockkitJson.name,
    sitemap: mockkitJson.sitemap,
    settings: mockkitJson.settings,
  }
}

export function writeManifest(manifest: ManifestJson, publicDir: string): void {
  fs.mkdirSync(publicDir, { recursive: true })
  const manifestPath = path.join(publicDir, 'mockkit-manifest.json')
  fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + '\n', 'utf8')
}

export function syncManifest(projectRoot: string, mockkitJson: MockkitJson): void {
  const manifest = convertToManifest(mockkitJson)
  const publicDir = path.resolve(projectRoot, mockkitJson.build.publicDir)
  writeManifest(manifest, publicDir)
}
