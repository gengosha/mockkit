import { describe, expect, it } from 'vitest'
import { formatBoxedLines, renderProgressBar } from '../../src/utils/stdout.js'

describe('renderProgressBar', () => {
  it('renders progress with a fixed width of 20 characters', () => {
    expect(renderProgressBar(0, 10)).toBe('[--------------------]')
    expect(renderProgressBar(5, 10)).toBe('[##########----------]')
    expect(renderProgressBar(10, 10)).toBe('[####################]')
  })

  it('handles boundary values safely', () => {
    expect(renderProgressBar(-5, 10)).toBe('[--------------------]')
    expect(renderProgressBar(50, 10)).toBe('[####################]')
    expect(renderProgressBar(0, 0)).toBe('[####################]')
  })
})

describe('formatBoxedLines', () => {
  it('formats multi-line text into a box', () => {
    const boxed = formatBoxedLines(['foo', 'barbaz'])
    expect(boxed).toBe('+--------+\n| foo    |\n| barbaz |\n+--------+')
  })

  it('excludes ANSI escape codes from width calculation', () => {
    const boxed = formatBoxedLines(['\u001B[31mred\u001B[0m', 'plain'])
    expect(boxed).toContain('| \u001B[31mred\u001B[0m   |')
    expect(boxed).toContain('| plain |')
  })
})
