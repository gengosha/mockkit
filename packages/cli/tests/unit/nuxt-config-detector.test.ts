import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { afterEach, describe, expect, it } from 'vitest'
import { NuxtConfigDetector } from '../../src/utils/config-detector/nuxt-config-detector.js'
import { cleanupTempDir, createTempProjectDir, writeTextFile } from '../helpers/temp-project.js'

const tempDirs: string[] = []
const currentDir = path.dirname(fileURLToPath(import.meta.url))

afterEach(() => {
  for (const dirPath of tempDirs.splice(0)) {
    cleanupTempDir(dirPath)
  }
})

function createProjectWithNuxtConfig(configText: string): string {
  const projectRoot = createTempProjectDir()
  tempDirs.push(projectRoot)
  writeTextFile(path.join(projectRoot, 'nuxt.config.ts'), configText)
  return projectRoot
}

describe('NuxtConfigDetector', () => {
  it('detects nuxt.config and returns configured values', () => {
    const fixturePath = path.resolve(currentDir, '../fixtures/nuxt.config.full.ts')
    const projectRoot = createProjectWithNuxtConfig(fs.readFileSync(fixturePath, 'utf8'))
    const detector = new NuxtConfigDetector(projectRoot)

    expect(detector.isDetected()).toBe(true)
    expect(detector.distDir()).toBe('build-public')
    expect(detector.publicDir()).toBe('static')
    expect(detector.devPort()).toBe(4321)
  })

  it('returns default values when settings are not specified', () => {
    const projectRoot = createProjectWithNuxtConfig('export default defineNuxtConfig({})')
    const detector = new NuxtConfigDetector(projectRoot)

    expect(detector.distDir()).toBe('.output/public')
    expect(detector.publicDir()).toBe('public')
    expect(detector.devPort()).toBe(3000)
  })
})
