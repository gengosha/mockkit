import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { afterEach, beforeAll, describe, expect, it } from 'vitest'
import { cleanupTempDir, createTempProjectDir, writeJsonFile } from '../helpers/temp-project.js'

const currentDir = path.dirname(fileURLToPath(import.meta.url))
const packageRoot = path.resolve(currentDir, '../..')
const cliDistPath = path.join(packageRoot, 'dist', 'index.js')
const tempDirs: string[] = []

beforeAll(() => {
  if (!fs.existsSync(cliDistPath)) {
    throw new Error(`CLI build artifact not found: ${cliDistPath}`)
  }
})

afterEach(() => {
  for (const dirPath of tempDirs.splice(0)) {
    cleanupTempDir(dirPath)
  }
})

function runCli(args: string[]): { status: number | null; stdout: string; stderr: string } {
  const result = spawnSync(process.execPath, [cliDistPath, ...args], {
    cwd: packageRoot,
    encoding: 'utf8',
  })
  return {
    status: result.status,
    stdout: result.stdout,
    stderr: result.stderr,
  }
}

describe('CLI non-interactive e2e', () => {
  it('fails when mockkit.json is missing for manifest', () => {
    const projectRoot = createTempProjectDir()
    tempDirs.push(projectRoot)

    const result = runCli(['manifest', projectRoot])
    expect(result.status).toBe(1)
    expect(result.stderr).toContain('mockkit.json does not exist')
  })

  it('fails when projectDir does not exist for generate', () => {
    const missingProjectRoot = path.join(createTempProjectDir(), 'missing')
    const result = runCli(['generate', missingProjectRoot])
    expect(result.status).toBe(1)
    expect(result.stderr).toContain('Project directory does not exist')
  })

  it('creates manifest file when manifest command succeeds', () => {
    const projectRoot = createTempProjectDir()
    tempDirs.push(projectRoot)
    writeJsonFile(path.join(projectRoot, 'mockkit.json'), {
      name: 'e2e-site',
      sitemap: [{ type: 'page', name: 'Top', path: '/' }],
      settings: { path: { normalizeTrailingSlash: 'preserve' } },
      build: {
        engine: 'manual',
        distDir: './dist',
        publicDir: './public',
        devPort: 3000,
        devCommand: 'npm run dev',
        generateCommand: 'npm run generate',
      },
    })

    const result = runCli(['manifest', projectRoot])
    expect(result.status).toBe(0)
    expect(fs.existsSync(path.join(projectRoot, 'public', 'mockkit-manifest.json'))).toBe(true)
  })
})
