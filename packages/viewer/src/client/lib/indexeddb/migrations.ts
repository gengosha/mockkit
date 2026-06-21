import type Dexie from 'dexie'

const VIEWER_DATABASE_SCHEMA_V1 = {
  uiStates: '&key',
}

export function registerViewerDatabaseMigrations(database: Dexie): void {
  database.version(1).stores(VIEWER_DATABASE_SCHEMA_V1)
}
