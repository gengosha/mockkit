import fs from 'node:fs'
import path from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanupTempDir, createTempProjectDir, writeJsonFile, writeTextFile } from '../helpers/temp-project.js'

const hoisted = vi.hoisted(() => ({
  inputSpy: vi.fn(),
  readCurrentApiKeySpy: vi.fn(),
  readMockkitDistDirSpy: vi.fn(),
  readMockkitSiteIdSpy: vi.fn(),
  writeMockkitSiteIdSpy: vi.fn(),
  assertMockkitJsonExistsSpy: vi.fn(),
  configureSpy: vi.fn(),
  statusUpdateSpy: vi.fn(),
  statusEndSpy: vi.fn(),
  exitSpy: vi.fn((payload: unknown) => {
    throw { __mockkitExit: true, payload }
  }),
}))

vi.mock('@inquirer/prompts', () => ({
  input: hoisted.inputSpy,
}))

vi.mock('../../src/utils/api-key.js', () => ({
  readCurrentApiKey: hoisted.readCurrentApiKeySpy,
}))

vi.mock('../../src/utils/mockkit-config.js', () => ({
  readMockkitDistDir: hoisted.readMockkitDistDirSpy,
  readMockkitSiteId: hoisted.readMockkitSiteIdSpy,
  writeMockkitSiteId: hoisted.writeMockkitSiteIdSpy,
}))

vi.mock('../../src/utils/project-assertions.js', () => ({
  assertMockkitJsonExists: hoisted.assertMockkitJsonExistsSpy,
}))

vi.mock('../../src/funcs/configure.js', () => ({
  configure: hoisted.configureSpy,
}))

vi.mock('../../src/utils/stdout.js', () => ({
  createStatusLineWriter: vi.fn(() => ({
    update: hoisted.statusUpdateSpy,
    end: hoisted.statusEndSpy,
  })),
  renderProgressBar: vi.fn(() => '[progress]'),
}))

vi.mock('../../src/utils/exit.js', () => ({
  exit: hoisted.exitSpy,
}))

import { publish } from '../../src/funcs/publish.js'

const tempDirs: string[] = []

beforeEach(() => {
  vi.clearAllMocks()
  vi.stubGlobal('fetch', vi.fn())
  hoisted.readCurrentApiKeySpy.mockReturnValue('mk_apikey_test')
  hoisted.readMockkitDistDirSpy.mockReturnValue('./dist')
  hoisted.readMockkitSiteIdSpy.mockReturnValue('site_1')
})

afterEach(() => {
  vi.unstubAllGlobals()
  for (const dirPath of tempDirs.splice(0)) {
    cleanupTempDir(dirPath)
  }
})

function createProjectWithDist(): { projectRoot: string; distPath: string } {
  const projectRoot = createTempProjectDir()
  tempDirs.push(projectRoot)
  const distPath = path.join(projectRoot, 'dist')
  fs.mkdirSync(distPath, { recursive: true })
  writeTextFile(path.join(distPath, 'index.html'), '<h1>hello</h1>')
  writeJsonFile(path.join(projectRoot, 'mockkit.json'), { name: 'fixture' })
  return { projectRoot, distPath }
}

describe('publish', () => {
  it('completes upload flow and calls success exit on success', async () => {
    const { projectRoot } = createProjectWithDist()
    const fetchMock = vi.mocked(fetch)
    fetchMock
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ siteVersionId: 'sv_1', urlIssueToken: 'token_1' }), { status: 200 }),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            uploadUrls: [
              {
                path: 'index.html',
                uploadUrl: 'https://upload.example.com/file',
                contentType: 'text/html',
                method: 'PUT',
              },
            ],
          }),
          { status: 200 },
        ),
      )
      .mockResolvedValueOnce(new Response('', { status: 200 }))
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ version: 12, publicUrl: 'https://mockkit.app/sites/site_1' }), { status: 200 }),
      )

    await expect(publish(projectRoot)).rejects.toMatchObject({
      __mockkitExit: true,
      payload: expect.objectContaining({ type: 'success', title: 'Publish completed' }),
    })
    expect(hoisted.writeMockkitSiteIdSpy).toHaveBeenCalledWith('site_1', projectRoot)
    expect(fetchMock).toHaveBeenCalledTimes(4)
  })

  it('does not upload the mockkit/laravel export marker', async () => {
    const { projectRoot, distPath } = createProjectWithDist()
    writeTextFile(path.join(distPath, '.mockkit-export'), '')
    writeTextFile(path.join(distPath, 'about', 'index.html'), '<h1>about</h1>')
    const fetchMock = vi.mocked(fetch)
    fetchMock
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ siteVersionId: 'sv_1', urlIssueToken: 'token_1' }), { status: 200 }),
      )
      .mockResolvedValueOnce(new Response(JSON.stringify({ message: 'stop here' }), { status: 403 }))

    await expect(publish(projectRoot)).rejects.toMatchObject({ __mockkitExit: true })

    const body = JSON.parse(String(fetchMock.mock.calls[1]?.[1]?.body)) as { files: { path: string }[] }
    expect(body.files.map(file => file.path).sort()).toEqual(['about/index.html', 'index.html'])
  })

  it('calls error exit when requesting upload URLs fails', async () => {
    const { projectRoot } = createProjectWithDist()
    const fetchMock = vi.mocked(fetch)
    fetchMock
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ siteVersionId: 'sv_1', urlIssueToken: 'token_1' }), { status: 200 }),
      )
      .mockResolvedValueOnce(new Response(JSON.stringify({ message: 'forbidden' }), { status: 403 }))

    await expect(publish(projectRoot)).rejects.toMatchObject({
      __mockkitExit: true,
      payload: expect.objectContaining({
        type: 'error',
        title: 'Publish failed',
        description: expect.stringContaining('Failed to request upload URLs'),
      }),
    })
    expect(fetchMock).toHaveBeenCalledTimes(2)
  })
})
