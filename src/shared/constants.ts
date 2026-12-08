export const APP_NAME = 'Gantry'
export const APP_ID = 'com.gantry.launcher'
/** Legacy database name, kept so an existing project registry survives the rename from "Starter". */
export const DB_NAME = 'starter'
export const MONGO_URI = 'mongodb://127.0.0.1:27017'
/** Holds projects and settings with local-file storage (the portable and Store default). */
export const DATA_FILE_NAME = 'gantry-data.json'

export const DEFAULT_HOTKEY = 'Control+Alt+Space'

export const WINDOW = {
  width: 372,
  collapsedHeight: 64,
  expandedHeight: 568,
  margin: 8
} as const
