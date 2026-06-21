export function createStatusLineWriter(): {
  update: (message: string) => void
  end: () => void
} {
  const isTty = Boolean(process.stdout.isTTY)
  let lastMessageLength = 0
  let hasWritten = false

  return {
    update(message: string) {
      if (!isTty) {
        console.log(message)
        return
      }
      const paddedMessage = message.padEnd(lastMessageLength)
      process.stdout.write(`\r${paddedMessage}`)
      lastMessageLength = Math.max(lastMessageLength, message.length)
      hasWritten = true
    },
    end() {
      if (!isTty || !hasWritten) {
        return
      }
      process.stdout.write('\n')
      lastMessageLength = 0
      hasWritten = false
    },
  }
}

export function renderProgressBar(current: number, total: number): string {
  const width = 20
  const safeCurrent = Math.max(0, Math.min(current, total))
  const ratio = total === 0 ? 1 : safeCurrent / total
  const filledCount = Math.round(ratio * width)
  const emptyCount = Math.max(0, width - filledCount)
  return `[${'#'.repeat(filledCount)}${'-'.repeat(emptyCount)}]`
}

export function formatBoxedLines(lines: string[]): string {
  const contentWidth = lines.reduce((maxWidth, line) => Math.max(maxWidth, stripAnsi(line).length), 0)
  const horizontalBorder = `+${'-'.repeat(contentWidth + 2)}+`
  const body = lines.map(line => {
    const padding = ' '.repeat(contentWidth - stripAnsi(line).length)
    return `| ${line}${padding} |`
  })

  return [horizontalBorder, ...body, horizontalBorder].join('\n')
}

function stripAnsi(value: string): string {
  return value.replace(/\u001B\[[0-9;]*m/g, '')
}
