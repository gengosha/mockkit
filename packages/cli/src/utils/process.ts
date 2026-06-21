import { type ChildProcess, type SpawnOptions, spawn } from 'node:child_process'

export function parseCommand(commandText: string): string[] {
  const tokens: string[] = []
  let current = ''
  let inSingleQuote = false
  let inDoubleQuote = false

  for (let i = 0; i < commandText.length; i += 1) {
    const char = commandText[i]

    if (char === '\\') {
      const next = commandText[i + 1]
      if (next === undefined) {
        throw new Error('Invalid command: trailing escape character')
      }
      current += next
      i += 1
      continue
    }

    if (!inDoubleQuote && char === "'") {
      inSingleQuote = !inSingleQuote
      continue
    }
    if (!inSingleQuote && char === '"') {
      inDoubleQuote = !inDoubleQuote
      continue
    }

    if (!inSingleQuote && !inDoubleQuote && /\s/.test(char)) {
      if (current.length > 0) {
        tokens.push(current)
        current = ''
      }
      continue
    }

    current += char
  }

  if (inSingleQuote || inDoubleQuote) {
    throw new Error('Invalid command: unclosed quote')
  }
  if (current.length > 0) {
    tokens.push(current)
  }
  if (tokens.length === 0) {
    throw new Error('Invalid command: command is empty')
  }

  return tokens
}

interface SpawnAndWaitParams {
  command: string
  args: string[]
  cwd: string
  name: string
  children: Set<ChildProcess>
  env?: NodeJS.ProcessEnv
  stdio?: SpawnOptions['stdio']
  onStdoutData?: (data: string) => void
}

export function spawnAndWait({
  command,
  args,
  cwd,
  name,
  children,
  env,
  stdio,
  onStdoutData,
}: SpawnAndWaitParams): Promise<void> {
  return new Promise<void>((resolve, reject) => {
    const child = spawn(command, args, {
      cwd,
      stdio: stdio ?? 'inherit',
      env: env ?? process.env,
    })
    children.add(child)

    if (onStdoutData && child.stdout) {
      child.stdout.on('data', chunk => {
        onStdoutData(chunk.toString())
      })
    }

    child.on('error', error => {
      children.delete(child)
      reject(new Error(`Failed to execute ${name}: ${error.message}`))
    })
    child.on('close', (code, signal) => {
      children.delete(child)
      if (signal) {
        reject(new Error(`${name} exited with signal ${signal}`))
        return
      }
      if (code === 0) {
        resolve()
        return
      }
      reject(new Error(`${name} exited with code ${code ?? 'unknown'}`))
    })
  })
}
