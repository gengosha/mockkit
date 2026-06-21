import { getLocale } from '../i18n'
import type { NoteSnapshot } from './types'

export function buildRenderKey(visibleState: boolean, snapshots: NoteSnapshot[]): string {
  if (!visibleState) {
    return `hidden:${getLocale()}`
  }
  if (snapshots.length === 0) {
    return `visible:empty:${getLocale()}`
  }

  return snapshots
    .map(snapshot => {
      return [
        snapshot.kind,
        snapshot.rectTop,
        snapshot.rectLeft,
        snapshot.rectWidth,
        snapshot.rectHeight,
        snapshot.vertical,
        snapshot.horizontal,
        snapshot.depth,
        snapshot.content,
      ].join('|')
    })
    .join('||')
    .concat(`::locale=${getLocale()}`)
}
