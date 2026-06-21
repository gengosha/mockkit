import fs from 'node:fs'
import path from 'node:path'
import { exit } from './exit.js'

export function assertProjectRootIsDirectory(projectRoot: string, commandName: string): void {
  if (!fs.existsSync(projectRoot) || !fs.statSync(projectRoot).isDirectory()) {
    exit({
      type: 'error',
      title: `${commandName} aborted`,
      description: `Project directory does not exist or is not a directory: ${projectRoot}`,
    })
  }
}

export function assertMockkitJsonExists(projectRoot: string, commandName: string): void {
  const mockkitJsonPath = path.join(projectRoot, 'mockkit.json')
  if (!fs.existsSync(mockkitJsonPath)) {
    exit({
      type: 'error',
      title: `${commandName} aborted`,
      description: `mockkit.json does not exist in project directory: ${projectRoot}`,
    })
  }
}
