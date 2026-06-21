import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

const CREDENTIALS_DIR = path.join(os.homedir(), '.mockkit')
const CREDENTIALS_PATH = path.join(CREDENTIALS_DIR, 'credentials.json')

export function readCurrentApiKey(): string | null {
  if (!fs.existsSync(CREDENTIALS_PATH)) {
    return null
  }

  const content = fs.readFileSync(CREDENTIALS_PATH, 'utf8').trim()
  if (content.length === 0) {
    return null
  }

  const data = JSON.parse(content) as { apiKey?: string }
  return typeof data.apiKey === 'string' && data.apiKey.length > 0 ? data.apiKey : null
}

export function saveApiKey(apiKey: string): void {
  fs.mkdirSync(CREDENTIALS_DIR, { recursive: true })
  fs.writeFileSync(CREDENTIALS_PATH, `${JSON.stringify({ apiKey }, null, 2)}\n`, 'utf8')
}

export function deleteApiKey(): void {
  if (!fs.existsSync(CREDENTIALS_PATH)) {
    return
  }
  fs.unlinkSync(CREDENTIALS_PATH)
}
