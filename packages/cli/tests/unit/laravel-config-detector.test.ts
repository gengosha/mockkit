import path from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { LaravelConfigDetector } from '../../src/utils/config-detector/laravel-config-detector.js'
import { cleanupTempDir, createTempProjectDir, writeJsonFile, writeTextFile } from '../helpers/temp-project.js'

const tempDirs: string[] = []

afterEach(() => {
  for (const dirPath of tempDirs.splice(0)) {
    cleanupTempDir(dirPath)
  }
})

function createLaravelProject(composerJson: unknown, options: { artisan?: boolean } = {}): string {
  const projectRoot = createTempProjectDir()
  tempDirs.push(projectRoot)
  if (options.artisan !== false) {
    writeTextFile(path.join(projectRoot, 'artisan'), '#!/usr/bin/env php\n<?php\n')
  }
  if (composerJson !== undefined) {
    writeJsonFile(path.join(projectRoot, 'composer.json'), composerJson)
  }
  return projectRoot
}

describe('LaravelConfigDetector', () => {
  it('detects a Laravel application and returns the defaults', () => {
    const projectRoot = createLaravelProject({ require: { php: '^8.2', 'laravel/framework': '^12.0' } })
    const detector = new LaravelConfigDetector(projectRoot)

    expect(detector.isDetected()).toBe(true)
    expect(detector.distDir()).toBe('.mockkit/dist')
    expect(detector.publicDir()).toBe('public')
    expect(detector.devPort()).toBe(8000)
    expect(detector.devCommand()).toBe('php artisan serve --port=8000')
    expect(detector.generateCommand()).toBe('php artisan mockkit:export')
    expect(detector.hasMockkitPackage()).toBe(false)
  })

  it('uses the "dev" Composer script when there is one', () => {
    const projectRoot = createLaravelProject({
      require: { 'laravel/framework': '^11.0' },
      scripts: { dev: ['Composer\\Config::disableProcessTimeout', 'npx concurrently "php artisan serve"'] },
    })

    expect(new LaravelConfigDetector(projectRoot).devCommand()).toBe('composer run dev')
  })

  it('finds mockkit/laravel in require-dev or require', () => {
    const inRequireDev = createLaravelProject({
      require: { 'laravel/framework': '^8.0' },
      'require-dev': { 'mockkit/laravel': '^1.0' },
    })
    const inRequire = createLaravelProject({ require: { 'laravel/framework': '^8.0', 'mockkit/laravel': '^1.0' } })

    expect(new LaravelConfigDetector(inRequireDev).hasMockkitPackage()).toBe(true)
    expect(new LaravelConfigDetector(inRequire).hasMockkitPackage()).toBe(true)
  })

  it('does not detect projects without artisan or laravel/framework', () => {
    expect(
      new LaravelConfigDetector(
        createLaravelProject({ require: { 'laravel/framework': '^12.0' } }, { artisan: false }),
      ).isDetected(),
    ).toBe(false)
    expect(
      new LaravelConfigDetector(createLaravelProject({ require: { 'symfony/console': '^7.0' } })).isDetected(),
    ).toBe(false)
    expect(new LaravelConfigDetector(createLaravelProject(undefined)).isDetected()).toBe(false)
  })

  it('ignores a broken composer.json', () => {
    const projectRoot = createLaravelProject(undefined)
    writeTextFile(path.join(projectRoot, 'composer.json'), '{ not json')

    const detector = new LaravelConfigDetector(projectRoot)
    expect(detector.isDetected()).toBe(false)
    expect(detector.devCommand()).toBe('php artisan serve --port=8000')
  })
})
