import fs from 'node:fs'
import path from 'node:path'
import { MockkitJson } from '../types/mockkit-json.js'

interface MockkitConfig {
  siteId?: string
  build?: {
    distDir?: string
    [key: string]: unknown
  }
  [key: string]: unknown
}

export function loadMockkitJson(projectRoot: string): MockkitJson {
  const mockkitJsonPath = path.join(projectRoot, 'mockkit.json')
  const mockkitJson = JSON.parse(fs.readFileSync(mockkitJsonPath, 'utf8'))
  return mockkitJson
}

export function readMockkitSiteId(projectRoot = process.cwd()): string | null {
  const parsed = readMockkitConfig(projectRoot)
  if (!parsed || typeof parsed !== 'object') {
    return null
  }

  if (typeof parsed.siteId !== 'string' || parsed.siteId.length === 0) {
    return null
  }

  return parsed.siteId
}

export function writeMockkitSiteId(siteId: string, projectRoot = process.cwd()): void {
  const mockkitJsonPath = path.resolve(projectRoot, 'mockkit.json')
  let parsed: MockkitConfig = {}
  if (fs.existsSync(mockkitJsonPath)) {
    const content = fs.readFileSync(mockkitJsonPath, 'utf8').trim()
    if (content.length > 0) {
      const maybeParsed = parseMockkitConfig(content)
      if (maybeParsed && typeof maybeParsed === 'object') {
        parsed = maybeParsed
      }
    }
  }

  parsed.siteId = siteId
  fs.writeFileSync(mockkitJsonPath, JSON.stringify(parsed, null, 2) + '\n', 'utf8')
}

export function readMockkitDistDir(projectRoot = process.cwd()): string | null {
  const parsed = readMockkitConfig(projectRoot)
  if (!parsed || typeof parsed !== 'object') {
    return null
  }

  if (typeof parsed.build !== 'object' || parsed.build === null) {
    return null
  }

  if (typeof parsed.build.distDir !== 'string' || parsed.build.distDir.length === 0) {
    return null
  }

  return parsed.build.distDir
}

function readMockkitConfig(projectRoot = process.cwd()): MockkitConfig | null {
  const mockkitJsonPath = path.resolve(projectRoot, 'mockkit.json')
  if (!fs.existsSync(mockkitJsonPath)) {
    return null
  }

  const content = fs.readFileSync(mockkitJsonPath, 'utf8').trim()
  if (content.length === 0) {
    return null
  }

  const parsed = parseMockkitConfig(content)
  if (!parsed || typeof parsed !== 'object') {
    return null
  }

  return parsed
}

function parseMockkitConfig(content: string): MockkitConfig | null {
  try {
    return JSON.parse(content) as MockkitConfig | null
  } catch {
    return null
  }
}
