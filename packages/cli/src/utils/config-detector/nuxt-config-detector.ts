import fs from 'node:fs'
import path from 'node:path'
import { type PackageManager } from '../../types/package-manager.js'
import { detectPackageManager, makeScriptRunCommand, readProjectPackageJson } from '../environment.js'
import { ConfigDetector } from './config-detector.js'

const NUXT_CONFIG_CANDIDATES = ['nuxt.config.ts', 'nuxt.config.js', 'nuxt.config.mjs', 'nuxt.config.cjs']

export class NuxtConfigDetector extends ConfigDetector {
  private readonly configPath: string | null
  private readonly configText: string | null

  constructor(projectRoot: string) {
    super(projectRoot)
    this.configPath = this.findConfigPath()
    this.configText = this.configPath ? fs.readFileSync(this.configPath, 'utf8') : null
  }

  isDetected(): boolean {
    return this.configPath !== null
  }

  distDir(): string {
    if (!this.configText) return '.output/public'

    const nitroPublicDirMatch = this.configText.match(
      /nitro\s*:\s*\{[\s\S]*?\boutput\s*:\s*\{[\s\S]*?\bpublicDir\s*:\s*['"`]([^'"`]+)['"`]/m,
    )
    if (nitroPublicDirMatch?.[1]) return nitroPublicDirMatch[1]

    const generateDirMatch = this.configText.match(/generate\s*:\s*\{[\s\S]*?\bdir\s*:\s*['"`]([^'"`]+)['"`]/m)
    if (generateDirMatch?.[1]) return generateDirMatch[1]

    return '.output/public'
  }

  publicDir(): string {
    if (!this.configText) return 'public'

    const publicDirMatch = this.configText.match(/dir\s*:\s*\{[\s\S]*?\bpublic\s*:\s*['"`]([^'"`]+)['"`]/m)
    if (publicDirMatch?.[1]) return publicDirMatch[1]

    return 'public'
  }

  devPort(): number {
    if (!this.configText) return 3000

    const devServerPortMatch = this.configText.match(/devServer\s*:\s*\{[\s\S]*?\bport\s*:\s*(\d{1,5})/m)
    if (devServerPortMatch?.[1]) return Number(devServerPortMatch[1])

    const serverPortMatch = this.configText.match(/server\s*:\s*\{[\s\S]*?\bport\s*:\s*(\d{1,5})/m)
    if (serverPortMatch?.[1]) return Number(serverPortMatch[1])

    return 3000
  }

  devCommand(): string {
    const packageJson = readProjectPackageJson(this.projectRoot)
    const packageManager = detectPackageManager(this.projectRoot)
    const scripts = packageJson?.scripts
    return scripts?.dev ? makeScriptRunCommand(packageManager, 'dev') : this.makeNuxtCliCommand(packageManager, 'dev')
  }

  generateCommand(): string {
    const packageJson = readProjectPackageJson(this.projectRoot)
    const packageManager = detectPackageManager(this.projectRoot)
    const scripts = packageJson?.scripts
    return scripts?.generate
      ? makeScriptRunCommand(packageManager, 'generate')
      : this.makeNuxtCliCommand(packageManager, 'generate')
  }

  private findConfigPath(): string | null {
    for (const candidate of NUXT_CONFIG_CANDIDATES) {
      const fullPath = path.join(this.projectRoot, candidate)
      if (fs.existsSync(fullPath) && fs.statSync(fullPath).isFile()) {
        return fullPath
      }
    }
    return null
  }

  private makeNuxtCliCommand(packageManager: PackageManager, subcommand: 'dev' | 'generate'): string {
    switch (packageManager) {
      case 'npm':
        return `npx nuxi ${subcommand}`
      case 'pnpm':
        return `pnpm exec nuxi ${subcommand}`
      case 'yarn':
        return `yarn exec nuxi ${subcommand}`
    }
  }
}
