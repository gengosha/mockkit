// This script is used to ensure that publishing to npm uses the settings
// from wrangler.jsonc.example.
// Additionally, it removes any developer local environment information
// that may be included in the built wrangler.json.
import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import { createRequire } from 'node:module'
import path from 'node:path'
import process from 'node:process'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const packageRoot = path.resolve(__dirname, '..')
const wranglerConfigPath = path.join(packageRoot, 'wrangler.jsonc')
const wranglerExamplePath = path.join(packageRoot, 'wrangler.jsonc.example')
const backupPath = path.join(packageRoot, 'wrangler.jsonc.publish-backup')
const builtWranglerJsonPath = path.join(packageRoot, 'dist', 'viewer', 'wrangler.json')
const require = createRequire(import.meta.url)
const vitePackageJsonPath = require.resolve('vite/package.json')
const viteBinPath = path.join(path.dirname(vitePackageJsonPath), 'bin', 'vite.js')

if (!fs.existsSync(wranglerExamplePath)) {
  console.error('wrangler.jsonc.example is missing.')
  process.exit(1)
}

const hasOriginalConfig = fs.existsSync(wranglerConfigPath)

try {
  if (hasOriginalConfig) {
    fs.copyFileSync(wranglerConfigPath, backupPath)
  }

  fs.copyFileSync(wranglerExamplePath, wranglerConfigPath)

  const build = spawnSync(process.execPath, [viteBinPath, 'build'], {
    cwd: packageRoot,
    stdio: 'inherit',
    env: process.env,
  })

  if (build.status !== 0) {
    process.exit(build.status ?? 1)
  }

  sanitizeBuiltWranglerJson()
} finally {
  if (fs.existsSync(backupPath)) {
    fs.copyFileSync(backupPath, wranglerConfigPath)
    fs.rmSync(backupPath, { force: true })
  } else {
    fs.rmSync(wranglerConfigPath, { force: true })
  }
}

function sanitizeBuiltWranglerJson() {
  if (!fs.existsSync(builtWranglerJsonPath)) {
    return
  }

  const wranglerJsonRaw = fs.readFileSync(builtWranglerJsonPath, 'utf-8')
  const wranglerJson = JSON.parse(wranglerJsonRaw)

  delete wranglerJson.configPath
  delete wranglerJson.userConfigPath

  fs.writeFileSync(builtWranglerJsonPath, JSON.stringify(wranglerJson))
}
