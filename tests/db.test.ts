import { MongoClient } from 'mongodb'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import type { ProjectInput } from '../src/shared/types'

const runDbTests = process.env.STARTER_DB_TESTS === '1'
const databaseName = `starter_test_${Date.now()}`

describe.skipIf(!runDbTests)('MongoDB data layer', () => {
  let db: typeof import('../src/main/db')
  let cleanupClient: MongoClient | null = null

  beforeAll(async () => {
    process.env.STARTER_MONGO_DB = databaseName
    db = await import('../src/main/db')
    const state = await db.connectDb()
    if (state.status !== 'connected') {
      throw new Error(`Could not connect to MongoDB for tests: ${state.error}`)
    }
  })

  afterAll(async () => {
    await db?.closeDb()
    cleanupClient = new MongoClient(process.env.STARTER_MONGO_URI ?? 'mongodb://127.0.0.1:27017', {
      serverSelectionTimeoutMS: 3000
    })
    try {
      await cleanupClient.connect()
      await cleanupClient.db(databaseName).dropDatabase()
    } finally {
      await cleanupClient.close()
    }
  })

  it('creates, updates, lists, and removes a project', async () => {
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

    const created = await db.createProject(input)
    expect(created.id).toBeTypeOf('string')
    expect(created.name).toBe('Test board')
    expect(created.runCount).toBe(0)

    const listed = await db.listProjects()
    expect(listed).toHaveLength(1)
    expect(listed[0].id).toBe(created.id)

    const updated = await db.updateProject(created.id, {
      ...input,
      name: 'Renamed board',
      port: 4400,
      url: 'http://localhost:4400'
    })
    expect(updated.name).toBe('Renamed board')
    expect(updated.port).toBe(4400)

    await db.markProjectStarted(created.id)
    const afterStart = await db.getProject(created.id)
    expect(afterStart?.runCount).toBe(1)
    expect(afterStart?.lastRunAt).not.toBeNull()

    await db.removeProject(created.id)
    expect(await db.listProjects()).toHaveLength(0)
  })

  it('persists settings', async () => {
    const initial = await db.getSettings()
    expect(initial.hotkey).toBeTypeOf('string')
    const next = await db.updateSettings({
      autoOpenBrowser: false,
      notifyOnReady: false,
      startCollapsed: true
    })
    expect(next.autoOpenBrowser).toBe(false)
    expect(next.notifyOnReady).toBe(false)
    expect(next.startCollapsed).toBe(true)

    const reread = await db.getSettings()
    expect(reread.startCollapsed).toBe(true)
  })

  it('persists runtime records for adoption', async () => {
    await db.saveRuntimeRecord({
      projectId: 'project-1',
      pid: 4242,
      startedAt: Date.now(),
      command: 'npm run dev',
      logPath: 'C:\\logs\\project-1.log',
      adopted: false
    })
    const records = await db.listRuntimeRecords()
    expect(records).toHaveLength(1)
    expect(records[0].pid).toBe(4242)

    await db.deleteRuntimeRecord('project-1')
    expect(await db.listRuntimeRecords()).toHaveLength(0)
  })
})
