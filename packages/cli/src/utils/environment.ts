import fs from 'node:fs'
import path from 'node:path'
import { PackageManager } from '../types/package-manager.js'

export function detectPackageManager(projectRoot: string): PackageManager {
  const packageManagerField = readPackageManagerField(projectRoot)
  if (typeof packageManagerField === 'string') {
    if (packageManagerField.startsWith('pnpm@')) return 'pnpm'
    if (packageManagerField.startsWith('yarn@')) return 'yarn'
    if (packageManagerField.startsWith('npm@')) return 'npm'
  }

  if (fs.existsSync(path.join(projectRoot, 'pnpm-lock.yaml'))) return 'pnpm'
  if (fs.existsSync(path.join(projectRoot, 'yarn.lock'))) return 'yarn'
  if (fs.existsSync(path.join(projectRoot, 'package-lock.json'))) return 'npm'

  return 'npm'
}

function readPackageManagerField(projectRoot: string): string | null {
  const packageJsonPath = path.join(projectRoot, 'package.json')
  if (!fs.existsSync(packageJsonPath) || !fs.statSync(packageJsonPath).isFile()) {
    return null
  }

  try {
    const packageJson = JSON.parse(fs.readFileSync(packageJsonPath, 'utf8')) as { packageManager?: unknown }
    return typeof packageJson.packageManager === 'string' ? packageJson.packageManager : null
  } catch {
    return null
  }
}

export function readProjectPackageJson(projectRoot: string): { scripts?: Record<string, unknown> } | null {
  const packageJsonPath = path.join(projectRoot, 'package.json')
  if (!fs.existsSync(packageJsonPath) || !fs.statSync(packageJsonPath).isFile()) {
    return null
  }

  try {
    return JSON.parse(fs.readFileSync(packageJsonPath, 'utf8'))
  } catch {
    return null
  }
}

export function makeScriptRunCommand(packageManager: PackageManager, scriptName: string): string {
  if (packageManager === 'yarn') return `yarn ${scriptName}`
  return `${packageManager} run ${scriptName}`
}
