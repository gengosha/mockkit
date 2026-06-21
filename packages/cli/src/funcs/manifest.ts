import path from 'node:path'
import { loadMockkitJson } from '../utils/mockkit-config.js'
import { syncManifest } from '../utils/mockkit-manifest.js'
import { assertMockkitJsonExists, assertProjectRootIsDirectory } from '../utils/project-assertions.js'

export function manifest(projectDir = '.'): void {
  const projectRoot = path.resolve(process.cwd(), projectDir)
  assertProjectRootIsDirectory(projectRoot, 'manifest')
  assertMockkitJsonExists(projectRoot, 'manifest')
  const mockkitJson = loadMockkitJson(projectRoot)
  syncManifest(projectRoot, mockkitJson)
}
