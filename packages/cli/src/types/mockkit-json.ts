import type { Engine } from './engine.js'
import type { ManifestJson } from './manifest-json.js'

export interface MockkitJson extends ManifestJson {
  build: {
    engine: Engine
    distDir: string
    publicDir: string
    devPort: number
    devCommand: string
    generateCommand: string
  }
}
