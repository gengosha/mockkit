// https://coolors.co/palette/ff595e-ff924c-ffca3a-c5ca30-8ac926-36949d-1982c4-4267ac-565aa0-6a4c93
const COMMENT_PIN_PALETTE = [
  '#ff595e',
  '#ff924c',
  '#ffca3a',
  '#c5ca30',
  '#8ac926',
  '#36949d',
  '#1982c4',
  '#4267ac',
  '#565aa0',
  '#6a4c93',
]

export function resolveCommentPinColor(seed: string): string {
  const normalized = seed.trim().toLowerCase()
  if (!normalized) {
    return COMMENT_PIN_PALETTE[0]
  }

  let hash = 2166136261
  for (let i = 0; i < normalized.length; i += 1) {
    hash ^= normalized.charCodeAt(i)
    hash = Math.imul(hash, 16777619)
  }

  const paletteIndex = (hash >>> 0) % COMMENT_PIN_PALETTE.length
  return COMMENT_PIN_PALETTE[paletteIndex]
}
