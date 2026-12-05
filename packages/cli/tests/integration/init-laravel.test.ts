import fs from 'node:fs'
import path from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanupTempDir, createTempProjectDir, writeJsonFile, writeTextFile } from '../helpers/temp-project.js'

interface PromptOptions {
  message: string
  default?: string
}

const hoisted = vi.hoisted(() => ({
  selectSpy: vi.fn(),
  inputSpy: vi.fn(),
  confirmSpy: vi.fn(),
  exitSpy: vi.fn((payload: unknown) => {
    throw { __mockkitExit: true, payload }
  }),
}))

vi.mock('@inquirer/prompts', () => ({
  select: hoisted.selectSpy,
  input: hoisted.inputSpy,
  confirm: hoisted.confirmSpy,
}))

vi.mock('../../src/utils/exit.js', () => ({
  exit: hoisted.exitSpy,
}))

import { init } from '../../src/funcs/init.js'

const tempDirs: string[] = []

beforeEach(() => {
  vi.clearAllMocks()
  // Accept every default; the project name has none.
  hoisted.inputSpy.mockImplementation(async (options: PromptOptions) => options.default ?? 'Laravel demo')
  hoisted.selectSpy.mockImplementation(async (options: PromptOptions) => options.default)
})

afterEach(() => {
  for (const dirPath of tempDirs.splice(0)) {
    cleanupTempDir(dirPath)
  }
})

function createLaravelSkeleton(composerJson: Record<string, unknown>): string {
  const projectRoot = createTempProjectDir()
  tempDirs.push(projectRoot)
  writeTextFile(path.join(projectRoot, 'artisan'), '#!/usr/bin/env php\n<?php\n')
  writeJsonFile(path.join(projectRoot, 'composer.json'), composerJson)
  fs.mkdirSync(path.join(projectRoot, 'public'))
  return projectRoot
}

async function runInit(projectRoot: string): Promise<{ type: string; description: string[] }> {
  try {
    await init(projectRoot)
  } catch (error) {
    if (typeof error === 'object' && error !== null && '__mockkitExit' in error) {
      return (error as unknown as { payload: { type: string; description: string[] } }).payload
    }
    throw error
  }
  throw new Error('init did not exit')
}

describe('init for a Laravel application', () => {
  it('preselects Laravel and writes mockkit.json with the Laravel defaults', async () => {
    const projectRoot = createLaravelSkeleton({
      require: { 'laravel/framework': '^12.0' },
      scripts: { dev: ['npx concurrently "php artisan serve" "npm run dev"'] },
    })

    const result = await runInit(projectRoot)

    expect(result.type).toBe('success')
    expect(hoisted.selectSpy.mock.calls[0]?.[0]).toMatchObject({ default: 'laravel' })
    const mockkitJson = JSON.parse(fs.readFileSync(path.join(projectRoot, 'mockkit.json'), 'utf8'))
    expect(mockkitJson).toMatchObject({
      name: 'Laravel demo',
      build: {
        engine: 'laravel',
        distDir: '.mockkit/dist',
        publicDir: 'public',
        devPort: 8000,
        devCommand: 'composer run dev',
        generateCommand: 'php artisan mockkit:export',
      },
    })
    expect(result.description).toContain('  composer require --dev mockkit/laravel')
    expect(result.description).toContain('  php artisan mockkit:install')
    expect(result.description.join('\n')).toContain('then run `npx @mockkit/cli generate`.')
  })

  it('does not ask to install mockkit/laravel when it is already required', async () => {
    const projectRoot = createLaravelSkeleton({
      require: { 'laravel/framework': '^8.0' },
      'require-dev': { 'mockkit/laravel': '^1.0' },
    })

    const result = await runInit(projectRoot)

    const mockkitJson = JSON.parse(fs.readFileSync(path.join(projectRoot, 'mockkit.json'), 'utf8'))
    expect(mockkitJson.build.devCommand).toBe('php artisan serve --port=8000')
    expect(result.description.join('\n')).not.toContain('composer require')
    expect(result.description).toContain('  php artisan mockkit:install')
  })

  it('aborts when Laravel is chosen but the project is not a Laravel application', async () => {
    const projectRoot = createTempProjectDir()
    tempDirs.push(projectRoot)
    hoisted.selectSpy.mockResolvedValue('laravel')

    const result = await runInit(projectRoot)

    expect(result.type).toBe('error')
    expect(fs.existsSync(path.join(projectRoot, 'mockkit.json'))).toBe(false)
  })

  it('keeps manual as the default for other projects', async () => {
    const projectRoot = createTempProjectDir()
    tempDirs.push(projectRoot)

    await runInit(projectRoot)

    expect(hoisted.selectSpy.mock.calls[0]?.[0]).toMatchObject({ default: 'manual' })
  })
})
