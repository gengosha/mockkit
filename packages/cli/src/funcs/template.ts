/**
 * Under Development
 */
import { input, select } from '@inquirer/prompts'
import chalk from 'chalk'
import { execSync } from 'node:child_process'
import fs from 'node:fs'
import { fileURLToPath } from 'node:url'
import { generateMockkitJson } from '../generators/mockkit.json.js'
import { overwritePackageJson } from '../utils/package-json.js'

interface InquireResult {
  projectName: string
  template: 'empty' | 'standard-11ty'
  packageManager: 'npm' | 'pnpm' | 'yarn'
}

export async function template(): Promise<void> {
  if (packageJsonExists()) {
    console.error('')
    console.error(chalk.red.bold('✖ [ERROR] init aborted'))
    console.error(chalk.red(`  package.json already exists in the current directory.`))
    console.error(chalk.yellow(`  Run this command in an empty directory.`))
    console.error('')
    process.exit(1)
  }

  const result = await inquire()
  execute(result)
}

async function inquire(): Promise<InquireResult> {
  const projectName = await input({
    message: 'Enter the project name',
    required: true,
  })

  const template = (await select({
    message: 'Select the template you want to use',
    choices: [
      { name: 'Empty', value: 'empty' },
      { name: 'Standard (11ty)', value: 'standard-11ty' },
    ],
    default: 'standard-11ty',
  })) satisfies 'empty' | 'standard-11ty'

  const packageManager = (await select({
    message: 'Select the package manager you want to use',
    choices: [
      { name: 'npm', value: 'npm' },
      { name: 'pnpm', value: 'pnpm' },
      { name: 'yarn', value: 'yarn' },
    ],
  })) satisfies 'npm' | 'pnpm' | 'yarn'

  return { projectName, template, packageManager }
}

function packageJsonExists(): boolean {
  return fs.existsSync('package.json')
}

function execute(result: InquireResult): void {
  let initCommand: string, addCommand: string, addDevCommand: string, mockkitJson: Record<string, any>
  const dependencies: string[] = []
  const devDependencies: string[] = [
    // TODO: Add @mockkit/viewer
  ]
  const localCliDependency = resolveLocalCliDependency()
  if (localCliDependency !== null) {
    devDependencies.push(localCliDependency)
  }
  const execOptions = { stdio: 'inherit' as const }

  switch (result.packageManager) {
    case 'npm':
      initCommand = `npm init -y`
      addCommand = `npm install`
      addDevCommand = `npm install --save-dev`
      // scripts = {}
      break
    case 'pnpm':
      initCommand = `pnpm init`
      addCommand = `pnpm add`
      addDevCommand = `pnpm add -D`
      // scripts = {}
      break
    case 'yarn':
      initCommand = `yarn init -y`
      addCommand = `yarn add`
      addDevCommand = `yarn add -D`
      // scripts = {}
      break
  }

  switch (result.template) {
    case 'empty':
      break
    case 'standard-11ty':
      dependencies.push('@11ty/eleventy')
      break
  }

  execSync(initCommand, execOptions)
  if (dependencies.length > 0) {
    execSync(addCommand + ' ' + dependencies.join(' '), execOptions)
  }
  if (devDependencies.length > 0) {
    execSync(addDevCommand + ' ' + devDependencies.join(' '), execOptions)
  }

  overwritePackageJson('package.json', {
    name: result.projectName,
    type: 'module',
    scripts: {
      dev: 'npx @mockkit/cli dev',
    },
  })

  switch (result.template) {
    case 'empty':
      mockkitJson = {}
      break
    case 'standard-11ty':
      mockkitJson = {
        build: {
          engine: 'manual',
          devPort: 3000,
        },
        viewer: {
          devPort: 3001,
        },
      }
      extract11tyTemplate()
      break
  }

  fs.writeFileSync('mockkit.json', generateMockkitJson(mockkitJson))
}

function resolveLocalCliDependency(): string | null {
  const localPackageJsonPath = '../package.json'
  const localCliDistPath = '../dist/index.js'
  if (!fs.existsSync(localPackageJsonPath) || !fs.existsSync(localCliDistPath)) {
    return null
  }

  try {
    const localPackageJson = JSON.parse(fs.readFileSync(localPackageJsonPath, 'utf8'))
    if (localPackageJson.name === '@mockkit/cli') {
      return '@mockkit/cli@file:..'
    }
  } catch {
    return null
  }

  return null
}

function extract11tyTemplate(): void {
  const zipPath = fileURLToPath(new URL('../../templates/standard-11ty.zip', import.meta.url))
  execSync(`unzip -o "${zipPath}" -d .`, { stdio: 'inherit' })
}
