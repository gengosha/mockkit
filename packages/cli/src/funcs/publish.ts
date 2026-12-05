import { input } from '@inquirer/prompts'
import chalk from 'chalk'
import mime from 'mime-types'
import fs from 'node:fs'
import path from 'node:path'
import { readCurrentApiKey } from '../utils/api-key.js'
import { exit } from '../utils/exit.js'
import { readMockkitDistDir, readMockkitSiteId, writeMockkitSiteId } from '../utils/mockkit-config.js'
import { assertMockkitJsonExists } from '../utils/project-assertions.js'
import { createStatusLineWriter, renderProgressBar } from '../utils/stdout.js'
import { configure } from './configure.js'

const DEFAULT_API_BASE_URL = 'https://api.mockkit.app'

interface PublishOptions {
  siteId?: string
  apiBaseUrl?: string
  distPath?: string
}

interface Site {
  id: string
  name: string
}

interface GetSitesResponse {
  sites: Site[]
}

interface CreateSiteRequest {
  name: string
}

interface CreateSiteResponse {
  id: string
}

interface RequestUploadResponse {
  siteVersionId: string
  urlIssueToken: string
}

interface UploadFileInput {
  path: string
  size: number
  contentType: string
}

interface UploadUrlItem {
  path: string
  uploadUrl: string
  contentType: string
  method: 'PUT'
}

interface UploadUrlsResponse {
  uploadUrls: UploadUrlItem[]
}

interface UploadedResponse {
  version: number
  publicUrl: string
}

interface ApiErrorResponse {
  message?: string
}

interface LocalFile {
  absolutePath: string
  relativePath: string
  size: number
  contentType: string
}

export async function publish(projectDir = '.', options: PublishOptions = {}): Promise<void> {
  const statusLine = createStatusLineWriter()
  try {
    const projectRoot = path.resolve(process.cwd(), projectDir)
    assertMockkitJsonExists(projectRoot, 'publish')

    const apiKey = await ensureApiKey()
    const apiBaseUrl = normalizeApiBaseUrl(options.apiBaseUrl ?? DEFAULT_API_BASE_URL)
    const distPathInput = options.distPath ?? readMockkitDistDir(projectRoot) ?? './dist'
    const distPath = path.resolve(projectRoot, distPathInput)

    const files = collectDistFiles(distPath)
    if (files.length === 0) {
      exit({
        type: 'error',
        title: 'Publish failed',
        description: `No files found under dist path: ${distPath}`,
      })
    }

    const siteId = await resolveSiteId({ optionSiteId: options.siteId, apiBaseUrl, apiKey, projectRoot })
    if (!siteId) {
      exit({
        type: 'error',
        title: 'Publish failed',
        description: 'Failed to resolve site ID',
      })
    }
    writeMockkitSiteId(siteId, projectRoot)

    statusLine.update('Requesting upload session...')
    const uploadSession = await requestJson<RequestUploadResponse>(
      `${apiBaseUrl}/api/v1/sites/${siteId}/request_upload`,
      {
        method: 'PUT',
        headers: authHeaders(apiKey),
      },
    )
    if (!uploadSession) {
      statusLine.end()
      exit({
        type: 'error',
        title: 'Publish failed',
        description: 'Failed to create upload session',
      })
    }
    statusLine.update('Upload session created.')

    const uploadUrlItems: UploadUrlItem[] = []
    const chunkSize = 100
    const totalChunks = Math.ceil(files.length / chunkSize)
    for (let index = 0; index < files.length; index += chunkSize) {
      const chunk = files.slice(index, index + chunkSize)
      const chunkNumber = Math.floor(index / chunkSize) + 1
      statusLine.update(`Requesting upload URLs (${chunkNumber}/${totalChunks})...`)
      const response = await requestJson<UploadUrlsResponse>(
        `${apiBaseUrl}/api/v1/site_versions/${uploadSession.siteVersionId}/upload_urls`,
        {
          method: 'POST',
          headers: authHeaders(apiKey),
          body: JSON.stringify({
            urlIssueToken: uploadSession.urlIssueToken,
            files: chunk.map(file => ({
              path: file.relativePath,
              size: file.size,
              contentType: file.contentType,
            })),
          } satisfies { urlIssueToken: string; files: UploadFileInput[] }),
        },
      )
      if (!response) {
        statusLine.end()
        exit({
          type: 'error',
          title: 'Publish failed',
          description: `Failed to request upload URLs for chunk ${chunkNumber}`,
        })
      }
      uploadUrlItems.push(...response.uploadUrls)
      statusLine.update(`Upload URLs received (${chunkNumber}/${totalChunks}) ${uploadUrlItems.length}/${files.length}`)
    }

    const fileByPath = new Map(files.map(file => [file.relativePath, file]))
    let uploadedCount = 0
    statusLine.update(
      `Uploading files ${renderProgressBar(uploadedCount, uploadUrlItems.length)} ${uploadedCount}/${uploadUrlItems.length}`,
    )
    for (const uploadItem of uploadUrlItems) {
      const localFile = fileByPath.get(uploadItem.path)
      if (!localFile) {
        statusLine.end()
        exit({
          type: 'error',
          title: 'Publish failed',
          description: `Upload URL returned unknown path: ${uploadItem.path}`,
        })
      }
      await uploadSingleFile(uploadItem, localFile)
      uploadedCount += 1
      statusLine.update(
        `Uploading files ${renderProgressBar(uploadedCount, uploadUrlItems.length)} ${uploadedCount}/${uploadUrlItems.length}`,
      )
    }

    const uploadedTotalBytes = files.reduce((sum, file) => sum + file.size, 0)
    statusLine.update('Notifying server upload completed...')
    const uploadedResponse = await requestJson<UploadedResponse>(
      `${apiBaseUrl}/api/v1/site_versions/${uploadSession.siteVersionId}/uploaded`,
      {
        method: 'POST',
        headers: authHeaders(apiKey),
        body: JSON.stringify({
          uploadedFileCount: files.length,
          uploadedTotalBytes,
        }),
      },
    )
    if (uploadedResponse === null) {
      statusLine.end()
      exit({
        type: 'error',
        title: 'Publish failed',
        description: 'Failed to notify server upload completed',
      })
    }
    statusLine.update('Server acknowledged upload completion.')

    statusLine.end()
    exit({
      type: 'success',
      title: 'Publish completed',
      description: [
        `Published ${files.length} files (${uploadedTotalBytes} bytes)` +
          ` to site ${siteId} (version ${chalk.bold(String(uploadedResponse.version))}).`,
        `${chalk.bold('Public URL:')} ${chalk.cyan.underline(uploadedResponse.publicUrl)}`,
      ],
    })
  } catch (error) {
    if (isExitSignal(error)) {
      throw error
    }
    statusLine.end()
    exit({
      type: 'error',
      title: 'Publish failed',
      description: error instanceof Error ? error.message : String(error),
    })
  }
}

async function ensureApiKey(): Promise<string> {
  let apiKey = readCurrentApiKey()
  if (apiKey && apiKey.length > 0) {
    return apiKey
  }

  await configure({})
  apiKey = readCurrentApiKey()
  if (!apiKey || apiKey.length === 0) {
    throw new Error('API Key is required to run publish. Run `mockkit configure` first.')
  }

  return apiKey
}

function normalizeApiBaseUrl(apiBaseUrl: string): string {
  return apiBaseUrl.replace(/\/+$/, '')
}

/**
 * Files at the root of the dist directory that are never uploaded. `.mockkit-export` is the marker that
 * `php artisan mockkit:export` (mockkit/laravel) leaves to recognize its own output directory.
 */
const IGNORED_ROOT_FILES = new Set(['.mockkit-export'])

function collectDistFiles(distPath: string): LocalFile[] {
  if (!fs.existsSync(distPath)) {
    throw new Error(`Dist path does not exist: ${distPath}`)
  }
  if (!fs.statSync(distPath).isDirectory()) {
    throw new Error(`Dist path is not a directory: ${distPath}`)
  }

  const files: LocalFile[] = []
  walkFiles(distPath, distPath, files)
  return files
}

function walkFiles(rootPath: string, currentPath: string, files: LocalFile[]): void {
  const entries = fs.readdirSync(currentPath, { withFileTypes: true })
  for (const entry of entries) {
    const absolutePath = path.join(currentPath, entry.name)
    if (entry.isDirectory()) {
      walkFiles(rootPath, absolutePath, files)
      continue
    }
    if (!entry.isFile()) {
      continue
    }

    const relativePath = path.relative(rootPath, absolutePath).split(path.sep).join('/')
    if (IGNORED_ROOT_FILES.has(relativePath)) {
      continue
    }

    const stat = fs.statSync(absolutePath)
    files.push({
      absolutePath,
      relativePath,
      size: stat.size,
      contentType: guessContentType(relativePath),
    })
  }
}

function guessContentType(filePath: string): string {
  const contentType = mime.contentType(path.extname(filePath).toLowerCase())
  if (!contentType) {
    return 'application/octet-stream'
  }

  return contentType
}

async function resolveSiteId(params: {
  optionSiteId?: string
  apiBaseUrl: string
  apiKey: string
  projectRoot: string
}): Promise<string | null> {
  if (params.optionSiteId && params.optionSiteId.length > 0) {
    return params.optionSiteId
  }

  const configSiteId = readMockkitSiteId(params.projectRoot)
  if (configSiteId && configSiteId.length > 0) {
    return configSiteId
  }

  const sitesResponse = await requestJson<GetSitesResponse>(`${params.apiBaseUrl}/api/v1/sites?page=1&limit=100`, {
    method: 'GET',
    headers: authHeaders(params.apiKey),
  })
  if (!sitesResponse) {
    return null
  }

  console.log('Available sites:')
  if (sitesResponse.sites.length === 0) {
    console.log('(none)')
  } else {
    for (const [index, site] of sitesResponse.sites.entries()) {
      console.log(`${index + 1}. ${site.name} (${site.id})`)
    }
  }

  const selectedSiteNumber = await input({
    message: 'Enter a site number from the list above (leave empty to create a new site):',
    required: false,
    validate(value: string) {
      const trimmed = value.trim()
      if (trimmed.length === 0) {
        return true
      }

      if (!/^\d+$/.test(trimmed)) {
        return 'Please enter a valid site number.'
      }

      const siteNumber = Number(trimmed)
      if (!Number.isInteger(siteNumber) || siteNumber < 1 || siteNumber > sitesResponse.sites.length) {
        return `Site number must be between 1 and ${sitesResponse.sites.length}.`
      }

      return true
    },
  })
  if (selectedSiteNumber.trim().length > 0) {
    const selectedIndex = Number(selectedSiteNumber.trim()) - 1
    return sitesResponse.sites[selectedIndex]!.id
  }

  const siteName = await input({
    message: 'Enter a name for the new site:',
    required: true,
    validate(value: string) {
      if (value.trim().length === 0) {
        return 'Site name is required.'
      }
      return true
    },
  })

  const newSite = await requestJson<CreateSiteResponse>(`${params.apiBaseUrl}/api/v1/sites`, {
    method: 'POST',
    headers: authHeaders(params.apiKey),
    body: JSON.stringify({ name: siteName.trim() } satisfies CreateSiteRequest),
  })
  if (!newSite) {
    return null
  }

  return newSite.id
}

async function uploadSingleFile(uploadItem: UploadUrlItem, file: LocalFile): Promise<void> {
  const body = fs.readFileSync(file.absolutePath)
  const response = await fetch(uploadItem.uploadUrl, {
    method: uploadItem.method,
    headers: {
      'Content-Type': uploadItem.contentType,
      'Content-Length': String(file.size),
    },
    body,
  })
  if (!response.ok) {
    const responseBody = await response.text()
    throw new Error(
      `Failed to upload "${uploadItem.path}" (${response.status}): ${responseBody || response.statusText}`,
    )
  }
}

function authHeaders(apiKey: string): Record<string, string> {
  return {
    Authorization: `Bearer ${apiKey}`,
    'Content-Type': 'application/json',
  }
}

async function requestJson<T = unknown>(url: string, init: RequestInit): Promise<T | null> {
  const response = await fetch(url, init)
  if (!response.ok) {
    let errorMessage = response.statusText
    try {
      const errorData = (await response.json()) as ApiErrorResponse
      if (typeof errorData.message === 'string' && errorData.message.length > 0) {
        errorMessage = errorData.message
      }
    } catch {
      // no-op
    }
    const method = init.method ?? 'GET'
    console.error(`API request failed (${response.status}) [${method} ${url}]: ${errorMessage}`)
    return null
  }

  return (await response.json()) as T
}

function isExitSignal(error: unknown): error is { __mockkitExit: true; payload: unknown } {
  return (
    typeof error === 'object' &&
    error !== null &&
    '__mockkitExit' in error &&
    (error as { __mockkitExit?: unknown }).__mockkitExit === true
  )
}
