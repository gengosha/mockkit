import { confirm, input, select } from '@inquirer/prompts'
import fs from 'node:fs'
import path from 'node:path'
import { Engine } from '../types/engine.js'
import { MockkitJson } from '../types/mockkit-json.js'
import { LARAVEL_PACKAGE_NAME, LaravelConfigDetector } from '../utils/config-detector/laravel-config-detector.js'
import { NuxtConfigDetector } from '../utils/config-detector/nuxt-config-detector.js'
import { detectPackageManager } from '../utils/environment.js'
import { exit } from '../utils/exit.js'
import { assertProjectRootIsDirectory } from '../utils/project-assertions.js'

interface InquireResult extends GeneratorResult {
  projectName: string
  generator: Engine
}

interface GeneratorResult {
  distDir: string
  publicDir: string
  devPort: number
  devCommand: string
  generateCommand: string
}

interface GeneratorPromptDefaults {
  distDir: string
  publicDir: string
  devPort: number
  devCommand: string
  generateCommand: string
}

export async function init(projectDir = '.'): Promise<void> {
  const projectRoot = path.resolve(process.cwd(), projectDir)
  assertProjectRootIsDirectory(projectRoot, 'init')

  const outputPath = path.join(projectRoot, 'mockkit.json')
  await confirmOverwrite(outputPath)

  const result = await inquire(projectRoot)
  const mockkitJson = makeMockkitJson(result)

  fs.writeFileSync(outputPath, JSON.stringify(mockkitJson, null, 2) + '\n')
  exit({
    type: 'success',
    title: 'MockKit project initialized!',
    description: [`mockkit.json created at ${outputPath}`, ...makeNextSteps(projectRoot, result.generator)],
  })
}

function makeNextSteps(projectRoot: string, generator: Engine): string[] {
  if (generator !== 'laravel') return []

  const steps = ['', 'Next steps:']
  if (!new LaravelConfigDetector(projectRoot).hasMockkitPackage()) {
    steps.push(`  composer require --dev ${LARAVEL_PACKAGE_NAME}`)
  }
  steps.push(
    '  php artisan mockkit:install',
    '  Add the pages to export to the "sitemap" in mockkit.json, then run `npx @mockkit/cli generate`.',
  )

  return steps
}

async function confirmOverwrite(outputPath: string): Promise<void> {
  if (fs.existsSync(outputPath)) {
    const shouldOverwrite = await confirm({
      message: 'It looks like this project is already initialized. Do you want to overwrite it?',
      default: false,
    })
    if (!shouldOverwrite) {
      process.exit(0)
    }
  }
}

async function inquire(projectRoot: string): Promise<InquireResult> {
  const projectName = await input({
    message: 'Enter the project name',
    required: true,
  })

  const generator = (await select({
    message: 'Select the static site generator you are using',
    choices: [
      { name: 'Other (manual setup)', value: 'manual' },
      { name: 'Nuxt', value: 'nuxt' },
      { name: 'Laravel (with the mockkit/laravel Composer package)', value: 'laravel' },
    ],
    default: detectEngine(projectRoot),
  })) satisfies Engine

  switch (generator) {
    case 'manual':
      return { projectName, generator, ...(await makeGeneratorResultForManual(projectRoot)) }
    case 'nuxt':
      return { projectName, generator, ...(await makeGeneratorResultForNuxt(projectRoot)) }
    case 'laravel':
      return { projectName, generator, ...(await makeGeneratorResultForLaravel(projectRoot)) }
  }
}

/**
 * The engine preselected in the prompt: the framework found in the project, or manual.
 */
export function detectEngine(projectRoot: string): Engine {
  if (new LaravelConfigDetector(projectRoot).isDetected()) return 'laravel'
  if (new NuxtConfigDetector(projectRoot).isDetected()) return 'nuxt'

  return 'manual'
}

async function inquireGeneratorResult(defaults: GeneratorPromptDefaults): Promise<GeneratorResult> {
  const distDir = await input({
    message: 'Enter the destination directory',
    required: true,
    default: defaults.distDir,
  })
  const publicDir = await input({
    message: 'Enter the public directory',
    required: true,
    default: defaults.publicDir,
  })
  const devPort = await input({
    message: 'Enter the development server port',
    required: true,
    default: String(defaults.devPort),
    validate: value => {
      const parsed = Number(value)
      return Number.isInteger(parsed) && parsed >= 1 && parsed <= 65535
        ? true
        : 'Please enter an integer between 1 and 65535.'
    },
  })
  const devCommand = await input({
    message: 'Enter the development server command',
    required: true,
    default: defaults.devCommand,
  })
  const generateCommand = await input({
    message: 'Enter the static site generation command',
    required: true,
    default: defaults.generateCommand,
  })

  return { distDir, publicDir, devPort: Number(devPort), devCommand, generateCommand }
}

async function makeGeneratorResultForManual(projectRoot: string): Promise<GeneratorResult> {
  const packageManager = detectPackageManager(projectRoot)

  return inquireGeneratorResult({
    distDir: './dist',
    publicDir: './public',
    devPort: 3000,
    devCommand: packageManager === 'yarn' ? 'yarn dev' : `${packageManager} run dev`,
    generateCommand: packageManager === 'yarn' ? 'yarn generate' : `${packageManager} run generate`,
  })
}

async function makeGeneratorResultForNuxt(projectRoot: string): Promise<GeneratorResult> {
  const detector = new NuxtConfigDetector(projectRoot)
  if (!detector.isDetected()) {
    exit({
      type: 'error',
      title: 'init aborted',
      description: 'Could not find nuxt.config.ts or nuxt.config.js.',
    })
  }

  return inquireGeneratorResult({
    distDir: detector.distDir(),
    publicDir: detector.publicDir(),
    devPort: detector.devPort(),
    devCommand: detector.devCommand(),
    generateCommand: detector.generateCommand(),
  })
}

async function makeGeneratorResultForLaravel(projectRoot: string): Promise<GeneratorResult> {
  const detector = new LaravelConfigDetector(projectRoot)
  if (!detector.isDetected()) {
    exit({
      type: 'error',
      title: 'init aborted',
      description: 'Could not find a Laravel application (an artisan file and laravel/framework in composer.json).',
    })
  }

  return inquireGeneratorResult({
    distDir: detector.distDir(),
    publicDir: detector.publicDir(),
    devPort: detector.devPort(),
    devCommand: detector.devCommand(),
    generateCommand: detector.generateCommand(),
  })
}

function makeMockkitJson(result: InquireResult): MockkitJson {
  const mockkitJson: MockkitJson = {
    name: result.projectName,
    settings: {
      path: {
        normalizeTrailingSlash: 'preserve',
      },
    },
    build: {
      engine: result.generator,
      distDir: result.distDir,
      publicDir: result.publicDir,
      devPort: result.devPort,
      devCommand: result.devCommand,
      generateCommand: result.generateCommand,
    },
    sitemap: [{ type: 'group', name: 'Home', content: [{ type: 'page', name: 'Root Page', path: '/' }] }],
  }

  return mockkitJson
}
