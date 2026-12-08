import { EventEmitter } from 'node:events'
import { MongoClient, ObjectId, type Db } from 'mongodb'
import { DB_NAME, MONGO_URI } from '@shared/constants'
import type {
  AppSettings,
  DbState,
  PackageManager,
  Project,
  ProjectInput,
  RuntimeRecord,
  StorageKind
} from '@shared/types'
import { DEFAULT_SETTINGS, normalizeSettings } from './settings-model'
import { FileStore } from './store'

export { DEFAULT_SETTINGS, normalizeSettings }

interface SettingsDoc extends AppSettings {
  _id: 'app'
}

interface ProjectDoc {
  _id?: ObjectId
  name: string
  path: string
  packageManager: PackageManager
  script: string | null
  command: string
  port: number | null
  url: string
  autoOpen: boolean
  createdAt: Date
  updatedAt: Date
  lastRunAt: Date | null
  runCount: number
}

interface RuntimeDoc extends RuntimeRecord {
  _id: string
}

/** GANTRY_* wins; STARTER_* is the original prefix and stays supported. */
function env(name: string): string | undefined {
  return process.env[`GANTRY_${name}`] ?? process.env[`STARTER_${name}`]
}

export interface StorageContext {
  /** electron-builder's portable .exe, recognised by the PORTABLE_EXECUTABLE_FILE it sets. */
  portable?: boolean
  /** A packaged build rather than `npm run dev`. */
  packaged?: boolean
  platform?: NodeJS.Platform
}

/**
 * Which backend holds projects and settings.
 *  - GANTRY_STORAGE=file|mongo forces one.
 *  - An explicit Mongo URI means MongoDB.
 *  - The downloadable builds (the portable .exe, the Microsoft Store package and every packaged
 *    Mac app, which only ships as a download) use a local file: the people running them have no
 *    database server.
 *  - Everything else keeps the original behaviour, a local MongoDB: `npm run dev` and an
 *    unpacked Windows build such as dist/win-unpacked. A Windows installer build would need to
 *    be added above.
 */
export function resolveStorageKind(context: StorageContext = {}): StorageKind {
  const forced = env('STORAGE')
  if (forced === 'file' || forced === 'mongo') return forced
  if (env('MONGO_URI')) return 'mongo'
  if (context.packaged && (context.platform ?? process.platform) === 'darwin') return 'file'
  return context.portable || process.windowsStore ? 'file' : 'mongo'
}

const stateBus = new EventEmitter()
let client: MongoClient | null = null
let database: Db | null = null
let connecting: Promise<DbState> | null = null
let fileStore: FileStore | null = null
let dataFile: string | null = null
let kind: StorageKind = resolveStorageKind()

let dbState: DbState = initialState()

function initialState(): DbState {
  return {
    kind,
    status: 'connecting',
    uri: kind === 'file' ? (dataFile ?? '') : (env('MONGO_URI') ?? MONGO_URI),
    database: kind === 'file' ? '' : (env('MONGO_DB') ?? DB_NAME),
    error: null
  }
}

/**
 * Tells the data layer where the local file lives and what kind of build this is, which decides
 * the default backend. This module has no Electron import, so the caller works that out. Call
 * once, before connectDb().
 */
export function configureStorage(options: { dataFile: string } & StorageContext): void {
  dataFile = options.dataFile
  kind = resolveStorageKind(options)
  fileStore = null
  dbState = initialState()
}

function setDbState(next: Partial<DbState>): DbState {
  dbState = { ...dbState, ...next }
  stateBus.emit('state', dbState)
  return dbState
}

export function getDbState(): DbState {
  return dbState
}

export function onDbState(listener: (state: DbState) => void): () => void {
  stateBus.on('state', listener)
  return () => stateBus.off('state', listener)
}

function getDbOrThrow(): Db {
  if (!database) {
    throw new Error('MongoDB is offline. Start the local service, then retry.')
  }
  return database
}

function fileOrThrow(): FileStore {
  if (!fileStore) throw new Error('Local storage is unavailable. Retry from the panel.')
  return fileStore
}

function friendlyError(error: unknown): string {
  const message = error instanceof Error ? error.message : String(error)
  if (/ECONNREFUSED|Server selection timed out|connect ETIMEDOUT/i.test(message)) {
    return `Can't reach MongoDB at ${dbState.uri}. Make sure the local MongoDB service is running.`
  }
  return message
}

function friendlyFileError(error: unknown): string {
  const code = (error as NodeJS.ErrnoException | undefined)?.code
  if (code === 'EACCES' || code === 'EPERM') {
    return "Gantry can't write to its data folder. Check the folder's permissions, then retry."
  }
  return error instanceof Error ? error.message : String(error)
}

async function ensureSettings(db: Db): Promise<AppSettings> {
  const collection = db.collection<SettingsDoc>('settings')
  const doc = await collection.findOne({ _id: 'app' })
  if (!doc) {
    await collection.updateOne({ _id: 'app' }, { $set: { ...DEFAULT_SETTINGS } }, { upsert: true })
    return { ...DEFAULT_SETTINGS }
  }
  return normalizeSettings(doc)
}

async function connectFile(): Promise<DbState> {
  setDbState({ kind: 'file', status: 'connecting', error: null, uri: dataFile ?? '', database: '' })
  try {
    if (!dataFile) throw new Error('No data file is configured.')
    const store = new FileStore(dataFile)
    await store.load()
    fileStore = store
    return setDbState({ status: 'connected', error: null })
  } catch (error) {
    fileStore = null
    return setDbState({ status: 'error', error: friendlyFileError(error) })
  }
}

export async function connectDb(): Promise<DbState> {
  if (kind === 'file') {
    if (fileStore && dbState.status === 'connected') return dbState
    if (connecting) return connecting
    connecting = connectFile().finally(() => {
      connecting = null
    })
    return connecting
  }

  if (database && dbState.status === 'connected') return dbState
  if (connecting) return connecting

  connecting = (async () => {
    setDbState({ status: 'connecting', error: null })
    const uri = env('MONGO_URI') ?? MONGO_URI
    const dbName = env('MONGO_DB') ?? DB_NAME
    setDbState({ kind: 'mongo', uri, database: dbName })

    if (client) {
      try {
        await client.close()
      } catch {
        // ignore stale client cleanup
      }
      client = null
      database = null
    }

    let next: MongoClient | null = null
    try {
      next = new MongoClient(uri, {
        serverSelectionTimeoutMS: 3000,
        connectTimeoutMS: 3000,
        maxPoolSize: 5
      })
      await next.connect()
      const db = next.db(dbName)
      await db.command({ ping: 1 })
      client = next
      database = db
      await ensureSettings(db)
      return setDbState({ status: 'connected', error: null, uri, database: dbName })
    } catch (error) {
      try {
        await next?.close()
      } catch {
        // ignore
      }
      return setDbState({ status: 'error', error: friendlyError(error) })
    }
  })().finally(() => {
    connecting = null
  })

  return connecting
}

export async function closeDb(): Promise<void> {
  if (kind === 'file') {
    try {
      await fileStore?.flush()
    } catch {
      // nothing more to do while quitting
    }
    return
  }
  try {
    await client?.close()
  } catch {
    // ignore
  }
  client = null
  database = null
}

function mapProject(doc: ProjectDoc & { _id: ObjectId }): Project {
  return {
    id: doc._id.toHexString(),
    name: doc.name,
    path: doc.path,
    packageManager: doc.packageManager,
    script: doc.script ?? null,
    command: doc.command,
    port: doc.port ?? null,
    url: doc.url,
    autoOpen: Boolean(doc.autoOpen),
    createdAt: new Date(doc.createdAt).toISOString(),
    updatedAt: new Date(doc.updatedAt).toISOString(),
    lastRunAt: doc.lastRunAt ? new Date(doc.lastRunAt).toISOString() : null,
    runCount: Number(doc.runCount ?? 0)
  }
}

function projectsCollection() {
  return getDbOrThrow().collection<ProjectDoc>('projects')
}

export async function listProjects(): Promise<Project[]> {
  if (kind === 'file') return fileStore ? fileStore.listProjects() : []
  if (!database) return []
  const docs = await projectsCollection().find({}).sort({ createdAt: 1, _id: 1 }).toArray()
  return docs.map(mapProject)
}

export async function getProject(id: string): Promise<Project | null> {
  if (kind === 'file') return fileOrThrow().getProject(id)
  if (!ObjectId.isValid(id)) return null
  const doc = await projectsCollection().findOne({ _id: new ObjectId(id) })
  return doc ? mapProject(doc as ProjectDoc & { _id: ObjectId }) : null
}

export async function createProject(input: ProjectInput): Promise<Project> {
  if (kind === 'file') return fileOrThrow().createProject(input)
  const now = new Date()
  const doc: ProjectDoc = {
    ...input,
    createdAt: now,
    updatedAt: now,
    lastRunAt: null,
    runCount: 0
  }
  const result = await projectsCollection().insertOne(doc)
  return mapProject({ ...doc, _id: result.insertedId })
}

export async function updateProject(id: string, input: ProjectInput): Promise<Project> {
  if (kind === 'file') return fileOrThrow().updateProject(id, input)
  if (!ObjectId.isValid(id)) throw new Error('Project not found.')
  const _id = new ObjectId(id)
  const result = await projectsCollection().findOneAndUpdate(
    { _id },
    { $set: { ...input, updatedAt: new Date() } },
    { returnDocument: 'after' }
  )
  if (!result) throw new Error('Project not found.')
  return mapProject(result as ProjectDoc & { _id: ObjectId })
}

export async function removeProject(id: string): Promise<void> {
  if (kind === 'file') return fileOrThrow().removeProject(id)
  if (!ObjectId.isValid(id)) return
  await projectsCollection().deleteOne({ _id: new ObjectId(id) })
  await deleteRuntimeRecord(id)
}

export async function markProjectStarted(id: string): Promise<void> {
  if (kind === 'file') return fileOrThrow().markProjectStarted(id)
  if (!ObjectId.isValid(id)) return
  await projectsCollection().updateOne(
    { _id: new ObjectId(id) },
    { $set: { lastRunAt: new Date() }, $inc: { runCount: 1 } }
  )
}

export async function getSettings(): Promise<AppSettings> {
  if (kind === 'file') return fileStore ? fileStore.getSettings() : { ...DEFAULT_SETTINGS }
  if (!database) return { ...DEFAULT_SETTINGS }
  const collection = database.collection<SettingsDoc>('settings')
  const doc = await collection.findOne({ _id: 'app' })
  return normalizeSettings(doc)
}

export async function updateSettings(
  patch: Partial<Omit<AppSettings, 'windowBounds'>> & { windowBounds?: AppSettings['windowBounds'] }
): Promise<AppSettings> {
  if (kind === 'file') return fileOrThrow().updateSettings(patch)
  if (!database) throw new Error('MongoDB is offline. Settings cannot be saved.')
  const collection = database.collection<SettingsDoc>('settings')
  await collection.updateOne({ _id: 'app' }, { $set: patch }, { upsert: true })
  const doc = await collection.findOne({ _id: 'app' })
  return normalizeSettings(doc)
}

export async function saveWindowBounds(bounds: AppSettings['windowBounds']): Promise<void> {
  try {
    if (kind === 'file') {
      await fileStore?.updateSettings({ windowBounds: bounds })
      return
    }
    if (!database) return
    await database
      .collection<SettingsDoc>('settings')
      .updateOne({ _id: 'app' }, { $set: { windowBounds: bounds } }, { upsert: true })
  } catch {
    // Window position is not worth surfacing an error for.
  }
}

function runtimesCollection() {
  return getDbOrThrow().collection<RuntimeDoc>('runtimes')
}

export async function listRuntimeRecords(): Promise<RuntimeRecord[]> {
  if (kind === 'file') return fileStore ? fileStore.listRuntimeRecords() : []
  if (!database) return []
  const docs = await runtimesCollection().find({}).toArray()
  return docs.map((doc) => ({
    projectId: doc.projectId,
    pid: doc.pid,
    startedAt: doc.startedAt,
    command: doc.command,
    logPath: doc.logPath,
    adopted: Boolean(doc.adopted)
  }))
}

export async function saveRuntimeRecord(record: RuntimeRecord): Promise<void> {
  try {
    if (kind === 'file') {
      await fileStore?.saveRuntimeRecord(record)
      return
    }
    if (!database) return
    await runtimesCollection().updateOne(
      { _id: record.projectId },
      { $set: { ...record } },
      { upsert: true }
    )
  } catch {
    // Runtime persistence is best-effort.
  }
}

export async function deleteRuntimeRecord(projectId: string): Promise<void> {
  try {
    if (kind === 'file') {
      await fileStore?.deleteRuntimeRecord(projectId)
      return
    }
    if (!database) return
    await runtimesCollection().deleteOne({ _id: projectId })
  } catch {
    // ignore
  }
}
