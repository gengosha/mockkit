import path from 'node:path'
import { loadMockkitJson } from '../utils/mockkit-config.js'
import { syncManifest } from '../utils/mockkit-manifest.js'
import { parseCommand, spawnAndWait } from '../utils/process.js'
import { assertMockkitJsonExists, assertProjectRootIsDirectory } from '../utils/project-assertions.js'

export async function generate(projectDir = '.'): Promise<void> {
  const projectRoot = path.resolve(process.cwd(), projectDir)
  assertProjectRootIsDirectory(projectRoot, 'generate')
  assertMockkitJsonExists(projectRoot, 'generate')
  const mockkitJson = loadMockkitJson(projectRoot)
  syncManifest(projectRoot, mockkitJson)

  const generateCommand = mockkitJson.build.generateCommand
  const [command, ...args] = parseCommand(generateCommand)

  await spawnAndWait({
    command,
    args,
    cwd: projectRoot,
    name: `generate command "${generateCommand}"`,
    children: new Set(),
  })
}
