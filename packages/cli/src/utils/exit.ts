import chalk from 'chalk'

interface BaseExitOptions {
  title: string
  description: string | string[]
}

interface ErrorExitOptions extends BaseExitOptions {
  type: 'error'
}

interface SuccessExitOptions extends BaseExitOptions {
  type: 'success'
}

type ExitOptions = ErrorExitOptions | SuccessExitOptions

export function exit(options: ErrorExitOptions): never
export function exit(options: SuccessExitOptions): void
export function exit({ type, title, description }: ExitOptions): void {
  const formattedDescription = Array.isArray(description)
    ? description.map(line => `  ${line}`).join('\n')
    : `  ${description}`

  if (type === 'error') {
    console.error(chalk.red.bold(`✖ [ERROR] ${title}`))
    console.error(chalk.red(formattedDescription))
    process.exit(1)
  } else {
    console.log(chalk.green.bold(`🎉 [SUCCESS] ${title}`))
    console.log(formattedDescription)
    process.exit(0)
  }
}
