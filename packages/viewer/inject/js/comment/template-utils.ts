import { getLocale, t } from '../i18n'

export function getCommentInitial(name: string): string {
  const trimmed = name.trim()
  if (!trimmed) {
    return '?'
  }
  return trimmed.slice(0, 1).toUpperCase()
}

export function resolveAvatarUrl(avatarUrl: string | null | undefined): string | null {
  if (typeof avatarUrl !== 'string') {
    return null
  }
  const trimmed = avatarUrl.trim()
  return trimmed.length > 0 ? trimmed : null
}

export function trimSummaryContent(content: string): string {
  const normalized = content.trim()
  if (!normalized) {
    return t('summary.empty')
  }
  return normalized.length > 28 ? `${normalized.slice(0, 28)}...` : normalized
}

export function formatCreatedAt(createdAt: string): string {
  const parsed = new Date(createdAt)
  if (Number.isNaN(parsed.getTime())) {
    return createdAt
  }
  return parsed.toLocaleString(getLocale())
}
