import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

export function createTempProjectDir(prefix = 'mockkit-cli-test-'): string {
  return fs.mkdtempSync(path.join(os.tmpdir(), prefix))
}

export function cleanupTempDir(dirPath: string): void {
  fs.rmSync(dirPath, { recursive: true, force: true })
}

export function writeJsonFile(filePath: string, data: unknown): void {
  fs.mkdirSync(path.dirname(filePath), { recursive: true })
  fs.writeFileSync(filePath, `${JSON.stringify(data, null, 2)}\n`, 'utf8')
}

export function writeTextFile(filePath: string, content: string): void {
  fs.mkdirSync(path.dirname(filePath), { recursive: true })
  fs.writeFileSync(filePath, content, 'utf8')
}
