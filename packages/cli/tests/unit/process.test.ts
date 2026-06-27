import { describe, expect, it } from 'vitest'
import { parseCommand } from '../../src/utils/process.js'

describe('parseCommand', () => {
  it('parses whitespace-separated commands into tokens', () => {
    expect(parseCommand('npm run build')).toEqual(['npm', 'run', 'build'])
  })

  it('parses commands with quotes and escape sequences', () => {
    expect(parseCommand('node -e "console.log(\\"hello\\")"')).toEqual(['node', '-e', 'console.log("hello")'])
    expect(parseCommand("echo 'foo bar' baz")).toEqual(['echo', 'foo bar', 'baz'])
  })

  it('throws for invalid command input', () => {
    expect(() => parseCommand('')).toThrow('Invalid command: command is empty')
    expect(() => parseCommand('echo "unterminated')).toThrow('Invalid command: unclosed quote')
    expect(() => parseCommand('echo test\\')).toThrow('Invalid command: trailing escape character')
  })
})
