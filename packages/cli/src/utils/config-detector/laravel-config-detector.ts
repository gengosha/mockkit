import fs from 'node:fs'
import path from 'node:path'
import { ConfigDetector } from './config-detector.js'

/** The Composer package that provides `php artisan mockkit:export`. */
export const LARAVEL_PACKAGE_NAME = 'mockkit/laravel'

const LARAVEL_DEV_PORT = 8000

interface ComposerJson {
  require?: Record<string, unknown>
  'require-dev'?: Record<string, unknown>
  scripts?: Record<string, unknown>
}

/**
 * Detects a Laravel application: an `artisan` file next to a composer.json that requires laravel/framework.
 */
export class LaravelConfigDetector extends ConfigDetector {
  private readonly composerJson: ComposerJson | null

  constructor(projectRoot: string) {
    super(projectRoot)
    this.composerJson = readComposerJson(projectRoot)
  }

  isDetected(): boolean {
    const artisanPath = path.join(this.projectRoot, 'artisan')
    if (!fs.existsSync(artisanPath) || !fs.statSync(artisanPath).isFile()) return false

    return hasPackage(this.composerJson?.require, 'laravel/framework')
  }

  /** Whether mockkit/laravel is in require or require-dev of composer.json. */
  hasMockkitPackage(): boolean {
    return (
      hasPackage(this.composerJson?.require, LARAVEL_PACKAGE_NAME) ||
      hasPackage(this.composerJson?.['require-dev'], LARAVEL_PACKAGE_NAME)
    )
  }

  distDir(): string {
    return '.mockkit/dist'
  }

  publicDir(): string {
    return 'public'
  }

  devPort(): number {
    return LARAVEL_DEV_PORT
  }

  /**
   * `composer run dev` when composer.json has a "dev" script (the default since Laravel 11: it starts the
   * application server and Vite together), otherwise `php artisan serve`.
   */
  devCommand(): string {
    if (this.composerJson?.scripts?.dev !== undefined) return 'composer run dev'

    return `php artisan serve --port=${LARAVEL_DEV_PORT}`
  }

  generateCommand(): string {
    return 'php artisan mockkit:export'
  }
}

function readComposerJson(projectRoot: string): ComposerJson | null {
  const composerJsonPath = path.join(projectRoot, 'composer.json')
  if (!fs.existsSync(composerJsonPath) || !fs.statSync(composerJsonPath).isFile()) return null

  try {
    const parsed: unknown = JSON.parse(fs.readFileSync(composerJsonPath, 'utf8'))
    return parsed !== null && typeof parsed === 'object' ? (parsed as ComposerJson) : null
  } catch {
    return null
  }
}

function hasPackage(requirements: Record<string, unknown> | undefined, name: string): boolean {
  return requirements !== undefined && requirements !== null && typeof requirements === 'object' && name in requirements
}
