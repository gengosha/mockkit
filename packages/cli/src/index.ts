#!/usr/bin/env node
import { Command, Option } from 'commander'
import packageJson from '../package.json' with { type: 'json' }
import { configure } from './funcs/configure.js'
import { dev } from './funcs/dev.js'
import { generate } from './funcs/generate.js'
import { init } from './funcs/init.js'
import { manifest } from './funcs/manifest.js'
import { publish } from './funcs/publish.js'

const program = new Command()

program.version(packageJson.version)

program
  .command('init')
  .description('Initialize a new mockkit project')
  .argument('[projectDir]', 'Project directory', '.')
  .action(init)
// program.command('template').description('Create a new project from a template').action(template)
program
  .command('dev')
  .description('Start the development server')
  .argument('[projectDir]', 'Project directory', '.')
  .option('--host <host>', 'Host bind address for viewer')
  .addOption(new Option('--supabase-url <url>', 'Supabase URL override for viewer').hideHelp())
  .addOption(new Option('--supabase-anon-key <key>', 'Supabase anon key override for viewer').hideHelp())
  .action((projectDir, options) => dev(projectDir, options))
program
  .command('generate')
  .description('Generate static site assets')
  .argument('[projectDir]', 'Project directory', '.')
  .action(generate)
program
  .command('manifest')
  .description('Sync mockkit-manifest.json')
  .argument('[projectDir]', 'Project directory', '.')
  .action(manifest)
program
  .command('configure')
  .description('Configure MockKit credentials')
  .option('-c, --clear', 'Clear credentials')
  .action(configure)
program
  .command('publish')
  .description('Upload build artifacts to MockKit')
  .argument('[projectDir]', 'Project directory', '.')
  .option('--site-id <id>', 'Site ID to publish')
  .option('--dist-path <path>', 'Build artifact directory')
  .addOption(new Option('--api-base-url <url>', 'API base URL override').default('https://api.mockkit.app').hideHelp())
  .action(publish)

program.parse()
