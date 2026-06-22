import chalk from 'chalk'
import { type ChildProcess } from 'node:child_process'
import fs from 'node:fs'
import { createRequire } from 'node:module'
import path from 'node:path'
import { loadMockkitJson } from '../utils/mockkit-config.js'
import { syncManifest } from '../utils/mockkit-manifest.js'
import { parseCommand, spawnAndWait } from '../utils/process.js'
import { assertMockkitJsonExists, assertProjectRootIsDirectory } from '../utils/project-assertions.js'
import { formatBoxedLines } from '../utils/stdout.js'

type DevCommandOptions = {
  host?: string
  supabaseUrl?: string
  supabaseAnonKey?: string
}

export async function dev(projectDir = '.', options: DevCommandOptions = {}): Promise<void> {
  const projectRoot = path.resolve(process.cwd(), projectDir)
  assertProjectRootIsDirectory(projectRoot, 'dev')
  assertMockkitJsonExists(projectRoot, 'dev')
  const mockkitJson = loadMockkitJson(projectRoot)
  syncManifest(projectRoot, mockkitJson)

  const devCommand = mockkitJson.build.devCommand
  const [command, ...args] = parseCommand(devCommand)
  const viewerDevInvocation = resolveViewerDevInvocation()
  const defaultUpstream = `http://localhost:${mockkitJson.build.devPort}`
  const viewerArgs = [...viewerDevInvocation.args, '--upstream', defaultUpstream]
  if (options.host) {
    viewerArgs.push('--host', options.host)
  }
  if (options.supabaseUrl) {
    viewerArgs.push('--supabase-url', options.supabaseUrl)
  }
  if (options.supabaseAnonKey) {
    viewerArgs.push('--supabase-anon-key', options.supabaseAnonKey)
  }
  const children = new Set<ChildProcess>()
  const stopWatchingMockkitJson = watchMockkitJsonAndSyncManifest(projectRoot)
  let viewerOutputBuffer = ''
  let hasShownViewerUrl = false

  try {
    await Promise.all([
      spawnAndWait({ command, args, cwd: projectRoot, name: `dev command "${devCommand}"`, children }),
      spawnAndWait({
        command: viewerDevInvocation.command,
        args: viewerArgs,
        cwd: projectRoot,
        name: '@mockkit/viewer serve',
        children,
        stdio: ['inherit', 'pipe', 'inherit'],
        onStdoutData: chunk => {
          // When the URL is found, it logs the port and the full URL to the console (and only shows this once).
          viewerOutputBuffer += chunk
          const lines = viewerOutputBuffer.split(/\r?\n/)
          viewerOutputBuffer = lines.pop() ?? ''

          for (const line of lines) {
            if (hasShownViewerUrl) {
              break
            }
            const viewerUrl = extractViewerUrlFromLogLine(line)
            if (!viewerUrl) {
              continue
            }

            hasShownViewerUrl = true
            console.log('')
            console.log(
              formatBoxedLines([
                `MockKit Viewer is running on port ${viewerUrl.port}.`,
                `${chalk.bold('Viewer URL:')} ${chalk.cyan.underline(viewerUrl.href)}`,
              ]),
            )
            console.log('')
          }
        },
      }),
    ])
  } finally {
    stopWatchingMockkitJson()
    for (const child of children) {
      if (!child.killed) {
        child.kill('SIGTERM')
      }
    }
  }
}

function watchMockkitJsonAndSyncManifest(projectRoot: string): () => void {
  let syncTimer: NodeJS.Timeout | undefined
  const watcher = fs.watch(projectRoot, (_eventType, filename) => {
    if (filename !== null && filename.toString() !== 'mockkit.json') {
      return
    }

    if (syncTimer) {
      clearTimeout(syncTimer)
    }
    syncTimer = setTimeout(() => {
      try {
        const latestMockkitJson = loadMockkitJson(projectRoot)
        syncManifest(projectRoot, latestMockkitJson)
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error)
        console.error(`Failed to sync manifest from mockkit.json: ${message}`)
      }
    }, 100)
  })

  watcher.on('error', error => {
    console.error(`Failed to watch mockkit.json: ${error.message}`)
  })

  return () => {
    if (syncTimer) {
      clearTimeout(syncTimer)
    }
    watcher.close()
  }
}

function resolveViewerDevInvocation(): { command: string; args: string[] } {
  const require = createRequire(import.meta.url)

  try {
    const viewerPackageJsonPath = require.resolve('@mockkit/viewer/package.json')
    const viewerPackageDir = path.dirname(viewerPackageJsonPath)
    const viewerCliPath = path.join(viewerPackageDir, 'dist-cli/cli.js')
    return { command: process.execPath, args: [viewerCliPath, 'serve'] }
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    throw new Error(`Failed to resolve @mockkit/viewer from @mockkit/cli dependencies: ${message}`)
  }
}

function extractViewerUrlFromLogLine(line: string): URL | null {
  const match = line.match(/https?:\/\/[^\s]+/)
  if (!match) {
    return null
  }

  try {
    const parsed = new URL(match[0])
    if (!parsed.port) {
      return null
    }
    return new URL('~/', parsed)
  } catch {
    return null
  }
}
