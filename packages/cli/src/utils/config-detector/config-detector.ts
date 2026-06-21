export abstract class ConfigDetector {
  constructor(protected readonly projectRoot: string) {}

  abstract isDetected(): boolean

  abstract distDir(): string

  abstract publicDir(): string

  abstract devPort(): number

  abstract devCommand(): string

  abstract generateCommand(): string
}
