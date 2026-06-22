#!/usr/bin/env node

import { spawn } from 'node:child_process'
import fs from 'node:fs'
import { createRequire } from 'node:module'
import os from 'node:os'
import path from 'node:path'
import process from 'node:process'
import { fileURLToPath } from 'node:url'

type ServeOptions = {
  port?: string
  host?: string
  upstream?: string
  supabaseUrl?: string
  supabaseAnonKey?: string
  wranglerArgs: string[]
}

function main(): void {
  const args = process.argv.slice(2)
  const [command, ...rest] = args

  if (!command || command === '--help' || command === '-h') {
    printHelp()
    process.exit(0)
  }

  if (command !== 'serve') {
    console.error(`Unknown command: ${command}`)
    printHelp()
    process.exit(1)
  }

  const options = parseServeArgs(rest)
  runServe(options)
}

function parseServeArgs(args: string[]): ServeOptions {
  const result: ServeOptions = { wranglerArgs: [] }

  for (let index = 0; index < args.length; index += 1) {
    const token = args[index]

    if (token === '--port' || token === '-p') {
      const value = args[index + 1]
      if (!value) {
        throw new Error(`${token} requires a value`)
      }
      result.port = value
      index += 1
      continue
    }

    if (token.startsWith('--port=')) {
      result.port = token.split('=').slice(1).join('=')
      continue
    }

    if (token === '--host') {
      const value = args[index + 1]
      if (!value) {
        throw new Error(`${token} requires a value`)
      }
      result.host = value
      index += 1
      continue
    }

    if (token.startsWith('--host=')) {
      result.host = token.split('=').slice(1).join('=')
      continue
    }

    if (token === '--upstream' || token === '-u') {
      const value = args[index + 1]
      if (!value) {
        throw new Error(`${token} requires a value`)
      }
      result.upstream = value
      index += 1
      continue
    }

    if (token.startsWith('--upstream=')) {
      result.upstream = token.split('=').slice(1).join('=')
      continue
    }

    if (token === '--supabase-url') {
      const value = args[index + 1]
      if (!value) {
        throw new Error(`${token} requires a value`)
      }
      result.supabaseUrl = value
      index += 1
      continue
    }

    if (token.startsWith('--supabase-url=')) {
      result.supabaseUrl = token.split('=').slice(1).join('=')
      continue
    }

    if (token === '--supabase-anon-key') {
      const value = args[index + 1]
      if (!value) {
        throw new Error(`${token} requires a value`)
      }
      result.supabaseAnonKey = value
      index += 1
      continue
    }

    if (token.startsWith('--supabase-anon-key=')) {
      result.supabaseAnonKey = token.split('=').slice(1).join('=')
      continue
    }

    result.wranglerArgs.push(token)
  }

  return result
}

function runServe(options: ServeOptions): void {
  const require = createRequire(import.meta.url)
  const wranglerPackageJsonPath = require.resolve('wrangler/package.json')
  const wranglerCliPath = path.join(path.dirname(wranglerPackageJsonPath), 'wrangler-dist', 'cli.js')
  const packageRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
  const workerScriptPath = path.join(packageRoot, 'dist', 'viewer', 'index.js')
  const assetsPath = path.join(packageRoot, 'dist', 'client')
  const tempConfigDirectory = fs.mkdtempSync(path.join(os.tmpdir(), 'mockkit-viewer-'))
  const wranglerConfigPath = path.join(tempConfigDirectory, 'wrangler.json')

  if (!fs.existsSync(workerScriptPath) || !fs.existsSync(assetsPath)) {
    console.error(
      'Built viewer assets are missing. Please reinstall @mockkit/viewer or run "npm pack" from the package source.',
    )
    process.exit(1)
  }

  // Generate a temporary wrangler.json configuration file for running wrangler dev locally.
  // Note: Environment variables from wrangler.jsonc are reserved for deployments, so they are intentionally excluded from the published package.
  fs.writeFileSync(
    wranglerConfigPath,
    JSON.stringify({
      name: 'viewer',
      compatibility_date: '2025-08-03',
      main: workerScriptPath,
      assets: {
        directory: assetsPath,
      },
    }),
  )

  const wranglerArgs = ['dev', '--config', wranglerConfigPath]
  if (options.port) {
    wranglerArgs.push('--port', options.port)
  }
  if (options.host) {
    wranglerArgs.push('--ip', options.host)
  }

  if (options.upstream) {
    wranglerArgs.push('--var', `DEFAULT_UPSTREAM:${options.upstream}`)
  } else {
    appendOptionalVar(wranglerArgs, 'DEFAULT_UPSTREAM')
  }
  appendOptionalVar(wranglerArgs, 'FRONTEND_URL')
  if (options.supabaseUrl) {
    wranglerArgs.push('--var', `SUPABASE_URL:${options.supabaseUrl}`)
  } else {
    appendOptionalVar(wranglerArgs, 'SUPABASE_URL')
  }
  if (options.supabaseAnonKey) {
    wranglerArgs.push('--var', `SUPABASE_ANON_KEY:${options.supabaseAnonKey}`)
  } else {
    appendOptionalVar(wranglerArgs, 'SUPABASE_ANON_KEY')
  }

  wranglerArgs.push(...options.wranglerArgs)

  const child = spawn(process.execPath, [wranglerCliPath, ...wranglerArgs], {
    cwd: packageRoot,
    env: process.env,
    stdio: 'inherit',
  })

  child.on('exit', code => {
    fs.rmSync(tempConfigDirectory, { recursive: true, force: true })
    process.exit(code ?? 0)
  })

  child.on('error', error => {
    fs.rmSync(tempConfigDirectory, { recursive: true, force: true })
    console.error(`Failed to start viewer server: ${error.message}`)
    process.exit(1)
  })
}

function appendOptionalVar(args: string[], key: string): void {
  const value = process.env[key]
  if (!value) {
    return
  }
  args.push('--var', `${key}:${value}`)
}

function printHelp(): void {
  console.log(`@mockkit/viewer

Usage:
  npx @mockkit/viewer serve [options] [-- <wrangler options>]

Options:
  -p, --port <port>        Set viewer port
  --host <host>            Set host for wrangler dev bind address
  -u, --upstream <url>     Set DEFAULT_UPSTREAM at runtime
  --supabase-url <url>     Set SUPABASE_URL at runtime
  --supabase-anon-key <k>  Set SUPABASE_ANON_KEY at runtime
  -h, --help               Show this help
`)
}

try {
  main()
} catch (error) {
  const message = error instanceof Error ? error.message : String(error)
  console.error(message)
  process.exit(1)
}
