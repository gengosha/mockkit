import { deepmerge } from 'deepmerge-ts'
import fs from 'node:fs'

interface PackageJsonOptions {
  name: string
  type: 'module'
  scripts: Record<string, string>
}

export function overwritePackageJson(original: string, overrides: Partial<PackageJsonOptions>) {
  const originalStr = fs.readFileSync(original, 'utf8')
  const originalJson = JSON.parse(originalStr)
  const mergedJson = deepmerge(originalJson, overrides)

  fs.writeFileSync(original, JSON.stringify(mergedJson, null, 2) + '\n', 'utf8')
}
