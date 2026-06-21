import Dexie, { type Table } from 'dexie'

import { registerViewerDatabaseMigrations } from './migrations'
import type { UiStateRecord } from './types'

export const VIEWER_DATABASE_NAME = 'mockkitViewerDb'

export class ViewerDatabase extends Dexie {
  uiStates!: Table<UiStateRecord, string>

  constructor() {
    super(VIEWER_DATABASE_NAME)
    registerViewerDatabaseMigrations(this)
  }
}
