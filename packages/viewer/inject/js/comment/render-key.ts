import { getLocale } from '../i18n'
import { buildAnchorSelector } from './anchor'
import type { ResolvedComment } from './types'

export function buildRenderKey(visibleState: boolean, resolvedComments: ResolvedComment[]): string {
  if (!visibleState || resolvedComments.length === 0) {
    return `${visibleState ? 'visible:empty' : 'hidden'}:${getLocale()}`
  }

  return resolvedComments
    .map(({ comment, anchor, isSelectorFallback }) => {
      const anchorPath = buildAnchorSelector(anchor)
      const rect = anchor.getBoundingClientRect()
      const rectKey = `${Math.round(rect.top)},${Math.round(rect.left)},${Math.round(rect.width)},${Math.round(rect.height)}`
      const replies = Array.isArray(comment.replies) ? comment.replies : []
      const repliesKey = replies
        .map(reply => `${reply.id}:${reply.content}:${reply.name}:${reply.avatarUrl ?? ''}:${reply.createdAt}`)
        .join(',')
      return `${comment.id}|${comment.selector}|${comment.content}|${comment.name}|${comment.avatarUrl ?? ''}|${comment.color}|${comment.isPastVersion ? 1 : 0}|${comment.isResolved ? 1 : 0}|${anchorPath}|${rectKey}|${repliesKey}|${isSelectorFallback ? 1 : 0}`
    })
    .join('||')
    .concat(`::locale=${getLocale()}`)
}
