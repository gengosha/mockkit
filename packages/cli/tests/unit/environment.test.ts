import fs from 'node:fs'
import path from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { detectPackageManager, makeScriptRunCommand, readProjectPackageJson } from '../../src/utils/environment.js'
import { cleanupTempDir, createTempProjectDir, writeJsonFile } from '../helpers/temp-project.js'

const tempDirs: string[] = []

afterEach(() => {
  for (const dirPath of tempDirs.splice(0)) {
    cleanupTempDir(dirPath)
  }
})

describe('detectPackageManager', () => {
  it('prefers the packageManager field when available', () => {
    const projectRoot = createTempProjectDir()
    tempDirs.push(projectRoot)
    writeJsonFile(path.join(projectRoot, 'package.json'), { packageManager: 'pnpm@10.0.0' })
    expect(detectPackageManager(projectRoot)).toBe('pnpm')
  })

  it('detects package manager from lockfile', () => {
    const projectRoot = createTempProjectDir()
    tempDirs.push(projectRoot)
    fs.writeFileSync(path.join(projectRoot, 'yarn.lock'), '', 'utf8')
    expect(detectPackageManager(projectRoot)).toBe('yarn')
  })

  it('falls back to npm when it cannot detect package manager', () => {
    const projectRoot = createTempProjectDir()
    tempDirs.push(projectRoot)
    expect(detectPackageManager(projectRoot)).toBe('npm')
  })
})

describe('readProjectPackageJson', () => {
  it('reads package.json', () => {
    const projectRoot = createTempProjectDir()
    tempDirs.push(projectRoot)
    writeJsonFile(path.join(projectRoot, 'package.json'), { scripts: { build: 'tsc' } })
    expect(readProjectPackageJson(projectRoot)).toEqual({ scripts: { build: 'tsc' } })
  })

  it('returns null for invalid JSON', () => {
    const projectRoot = createTempProjectDir()
    tempDirs.push(projectRoot)
    fs.writeFileSync(path.join(projectRoot, 'package.json'), '{ invalid json }', 'utf8')
    expect(readProjectPackageJson(projectRoot)).toBeNull()
  })
})

describe('makeScriptRunCommand', () => {
  it('returns the correct command for each package manager', () => {
    expect(makeScriptRunCommand('npm', 'dev')).toBe('npm run dev')
    expect(makeScriptRunCommand('pnpm', 'dev')).toBe('pnpm run dev')
    expect(makeScriptRunCommand('yarn', 'dev')).toBe('yarn dev')
  })
})
