import fs from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import type { ProjectInput } from '../src/shared/types'
import { FileStore, parseStoredData } from '../src/main/store'
import { DEFAULT_SETTINGS } from '../src/main/settings-model'

const input: ProjectInput = {
  name: 'Test board',
  path: 'C:\\Projects\\Test Board',
  packageManager: 'npm',
  script: 'dev',
  command: 'npm run dev',
  port: 4321,
  url: 'http://localhost:4321',
  autoOpen: true
}

describe('FileStore (zero-setup local storage)', () => {
  let dir: string
  let file: string

  beforeEach(async () => {
    dir = await fs.mkdtemp(path.join(os.tmpdir(), 'gantry-store-'))
    file = path.join(dir, 'nested', 'gantry-data.json')
  })

  afterEach(async () => {
    await fs.rm(dir, { recursive: true, force: true })
  })

  it('creates the data file and its folder on first load', async () => {
    const store = new FileStore(file)
    await store.load()
    const written = JSON.parse(await fs.readFile(file, 'utf8'))
    expect(written.projects).toEqual([])
    expect(store.listProjects()).toEqual([])
    expect(store.getSettings()).toEqual(DEFAULT_SETTINGS)
  })

  it('creates, updates, lists, starts and removes a project', async () => {
    const store = new FileStore(file)
    await store.load()

    const created = await store.createProject(input)
    expect(created.id).toMatch(/^[0-9a-f]{24}$/)
    expect(created.runCount).toBe(0)
    expect(created.lastRunAt).toBeNull()
    expect(store.listProjects()).toHaveLength(1)

    const updated = await store.updateProject(created.id, { ...input, name: 'Renamed', port: 4400 })
    expect(updated.name).toBe('Renamed')
    expect(updated.port).toBe(4400)
    expect(updated.createdAt).toBe(created.createdAt)

    await store.markProjectStarted(created.id)
    const started = store.getProject(created.id)
    expect(started?.runCount).toBe(1)
    expect(started?.lastRunAt).not.toBeNull()

    await store.removeProject(created.id)
    expect(store.listProjects()).toHaveLength(0)
    expect(store.getProject(created.id)).toBeNull()
  })

  it('rejects updating a project that does not exist', async () => {
    const store = new FileStore(file)
    await store.load()
    await expect(store.updateProject('missing', input)).rejects.toThrow('Project not found.')
  })

  it('persists everything across a restart', async () => {
    const first = new FileStore(file)
    await first.load()
    const created = await first.createProject(input)
    await first.updateSettings({ startCollapsed: true, autoOpenBrowser: false })
    await first.saveRuntimeRecord({
      projectId: created.id,
      pid: 4242,
      startedAt: 1_700_000_000_000,
      command: 'npm run dev',
      logPath: 'C:\\logs\\a.log',
      adopted: false
    })

    const second = new FileStore(file)
    await second.load()
    expect(second.listProjects().map((p) => p.name)).toEqual(['Test board'])
    expect(second.getSettings().startCollapsed).toBe(true)
    expect(second.getSettings().autoOpenBrowser).toBe(false)
    expect(second.listRuntimeRecords()[0].pid).toBe(4242)
  })

  it('keeps projects in creation order', async () => {
    const store = new FileStore(file)
    await store.load()
    const a = await store.createProject({ ...input, name: 'A' })
    await new Promise((resolve) => setTimeout(resolve, 5))
    const b = await store.createProject({ ...input, name: 'B' })
    expect(store.listProjects().map((p) => p.id)).toEqual([a.id, b.id])
  })

  it('normalises settings and ignores garbage', async () => {
    const store = new FileStore(file)
    await store.load()
    const next = await store.updateSettings({
      windowBounds: { x: 10.6, y: 20.2 },
      hotkey: '   '
    })
    expect(next.windowBounds).toEqual({ x: 11, y: 20 })
    expect(next.hotkey).toBe(DEFAULT_SETTINGS.hotkey)

    await fs.writeFile(
      file,
      JSON.stringify({ settings: { startCollapsed: 'yes', windowBounds: { x: 'a' } } }),
      'utf8'
    )
    const reread = new FileStore(file)
    await reread.load()
    expect(reread.getSettings().startCollapsed).toBe(false)
    expect(reread.getSettings().windowBounds).toBeNull()
  })

  it('upserts and deletes runtime records, and drops them with their project', async () => {
    const store = new FileStore(file)
    await store.load()
    const project = await store.createProject(input)
    const record = {
      projectId: project.id,
      pid: 1,
      startedAt: 1,
      command: 'npm run dev',
      logPath: 'x.log',
      adopted: false
    }
    await store.saveRuntimeRecord(record)
    await store.saveRuntimeRecord({ ...record, pid: 2 })
    expect(store.listRuntimeRecords()).toHaveLength(1)
    expect(store.listRuntimeRecords()[0].pid).toBe(2)

    await store.removeProject(project.id)
    expect(store.listRuntimeRecords()).toHaveLength(0)
  })

  it('sets an unreadable data file aside and starts clean instead of crashing', async () => {
    await fs.mkdir(path.dirname(file), { recursive: true })
    await fs.writeFile(file, '{ this is not json', 'utf8')

    const store = new FileStore(file)
    await store.load()
    expect(store.listProjects()).toEqual([])

    const names = await fs.readdir(path.dirname(file))
    const backup = names.find((name) => name.includes('.corrupt-'))
    expect(backup).toBeDefined()
    expect(await fs.readFile(path.join(path.dirname(file), backup as string), 'utf8')).toBe(
      '{ this is not json'
    )
  })

  it('drops malformed project entries but keeps the good ones', () => {
    const data = parseStoredData(
      JSON.stringify({
        projects: [
          { id: 'a1', name: 'Good', path: 'C:\\x', command: 'npm run dev', port: 3000 },
          { name: 'No id', path: 'C:\\y', command: 'npm run dev' },
          'nonsense',
          null
        ]
      })
    )
    expect(data.projects.map((p) => p.id)).toEqual(['a1'])
    expect(data.projects[0].packageManager).toBe('npm')
    expect(data.projects[0].url).toBe('')
  })

  it('serialises concurrent writers and leaves no temp files behind', async () => {
    const store = new FileStore(file)
    await store.load()
    await Promise.all(
      Array.from({ length: 25 }, (_, i) => store.createProject({ ...input, name: `P${i}` }))
    )
    await store.flush()

    const reread = new FileStore(file)
    await reread.load()
    expect(reread.listProjects()).toHaveLength(25)

    const names = await fs.readdir(path.dirname(file))
    expect(names.filter((name) => name.endsWith('.tmp'))).toEqual([])
  })
})

describe('storage backend selection', () => {
  const saved = { ...process.env }
  // Electron adds `windowsStore` to process; plain Node (vitest) has none, so toggle it by hand.
  const proc = process as unknown as { windowsStore?: boolean }

  afterEach(() => {
    process.env = { ...saved }
    delete proc.windowsStore
  })

  async function kind(portable?: boolean): Promise<string> {
    const { resolveStorageKind } = await import('../src/main/db')
    return resolveStorageKind({ portable })
  }

  async function kindOf(context: import('../src/main/db').StorageContext): Promise<string> {
    const { resolveStorageKind } = await import('../src/main/db')
    return resolveStorageKind(context)
  }

  // A developer may have these set on their own machine; the tests must not depend on that.
  function clearStorageEnv(): void {
    delete process.env.GANTRY_STORAGE
    delete process.env.STARTER_STORAGE
    delete process.env.GANTRY_MONGO_URI
    delete process.env.STARTER_MONGO_URI
  }

  it('keeps MongoDB for a development run or an unpacked build, exactly as before', async () => {
    clearStorageEnv()
    expect(await kind()).toBe('mongo')
    expect(await kind(false)).toBe('mongo')
  })

  it('defaults to local file storage in the portable download', async () => {
    clearStorageEnv()
    expect(await kind(true)).toBe('file')
  })

  it('defaults to local file storage inside a Store (MSIX) package', async () => {
    clearStorageEnv()
    proc.windowsStore = true
    expect(await kind()).toBe('file')
  })

  it('honours an explicit override and an explicit Mongo URI', async () => {
    clearStorageEnv()
    process.env.GANTRY_STORAGE = 'file'
    expect(await kind()).toBe('file')

    delete process.env.GANTRY_STORAGE
    proc.windowsStore = true
    process.env.STARTER_MONGO_URI = 'mongodb://127.0.0.1:27017'
    expect(await kind()).toBe('mongo')
  })

  it('defaults to local file storage in the packaged Mac app, which only ships as a download', async () => {
    clearStorageEnv()
    expect(await kindOf({ packaged: true, platform: 'darwin' })).toBe('file')
    // `npm run dev` on a Mac keeps the development default.
    expect(await kindOf({ packaged: false, platform: 'darwin' })).toBe('mongo')
  })

  it('leaves an unpacked Windows build on MongoDB, as the daily copy expects', async () => {
    clearStorageEnv()
    expect(await kindOf({ packaged: true, platform: 'win32' })).toBe('mongo')
    expect(await kindOf({ packaged: true, portable: true, platform: 'win32' })).toBe('file')
  })

  it('lets the packaged Mac app use MongoDB when asked to', async () => {
    clearStorageEnv()
    process.env.GANTRY_STORAGE = 'mongo'
    expect(await kindOf({ packaged: true, platform: 'darwin' })).toBe('mongo')

    delete process.env.GANTRY_STORAGE
    process.env.GANTRY_MONGO_URI = 'mongodb://127.0.0.1:27017'
    expect(await kindOf({ packaged: true, platform: 'darwin' })).toBe('mongo')
  })

  it('lets the portable download use MongoDB when asked to', async () => {
    clearStorageEnv()
    process.env.GANTRY_STORAGE = 'mongo'
    expect(await kind(true)).toBe('mongo')

    delete process.env.GANTRY_STORAGE
    process.env.GANTRY_MONGO_URI = 'mongodb://127.0.0.1:27017'
    expect(await kind(true)).toBe('mongo')
  })

  it('saves the portable download’s projects to the data file, with no database server', async () => {
    clearStorageEnv()
    const db = await import('../src/main/db')
    const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'gantry-portable-'))
    const dataFile = path.join(dir, 'gantry-data.json')
    try {
      db.configureStorage({ dataFile, portable: true })
      expect(await db.connectDb()).toMatchObject({ kind: 'file', status: 'connected', uri: dataFile })

      await db.createProject(input)
      await db.closeDb()

      const written = JSON.parse(await fs.readFile(dataFile, 'utf8'))
      expect(written.projects.map((p: { name: string }) => p.name)).toEqual([input.name])
    } finally {
      await fs.rm(dir, { recursive: true, force: true })
    }
  })
})
