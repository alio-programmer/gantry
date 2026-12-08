import { randomBytes } from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import type {
  AppSettings,
  PackageManager,
  Project,
  ProjectInput,
  RuntimeRecord
} from '@shared/types'
import { normalizeSettings } from './settings-model'

/**
 * Zero-setup local storage: one JSON file in the app's data folder. It is the
 * default for the portable download and the Microsoft Store package, where users
 * have no database server, and it mirrors the MongoDB layer's behaviour so the
 * rest of the app cannot tell the two apart. No Electron imports, so it is
 * unit-testable in plain Node.
 */

const FILE_VERSION = 1
const PACKAGE_MANAGERS: PackageManager[] = ['npm', 'pnpm', 'yarn', 'bun']

interface StoredProject {
  id: string
  name: string
  path: string
  packageManager: PackageManager
  script: string | null
  command: string
  port: number | null
  url: string
  autoOpen: boolean
  createdAt: string
  updatedAt: string
  lastRunAt: string | null
  runCount: number
}

interface StoredData {
  version: number
  settings: Partial<AppSettings>
  projects: StoredProject[]
  runtimes: RuntimeRecord[]
}

const emptyData = (): StoredData => ({ version: FILE_VERSION, settings: {}, projects: [], runtimes: [] })

const isString = (value: unknown): value is string => typeof value === 'string'

function sanitizeProject(raw: unknown): StoredProject | null {
  if (!raw || typeof raw !== 'object') return null
  const p = raw as Record<string, unknown>
  if (!isString(p.id) || !p.id || !isString(p.name) || !isString(p.path) || !isString(p.command)) {
    return null
  }
  const now = new Date().toISOString()
  const port = typeof p.port === 'number' && Number.isInteger(p.port) ? p.port : null
  return {
    id: p.id,
    name: p.name,
    path: p.path,
    packageManager: PACKAGE_MANAGERS.includes(p.packageManager as PackageManager)
      ? (p.packageManager as PackageManager)
      : 'npm',
    script: isString(p.script) ? p.script : null,
    command: p.command,
    port,
    url: isString(p.url) ? p.url : '',
    autoOpen: Boolean(p.autoOpen),
    createdAt: isString(p.createdAt) ? p.createdAt : now,
    updatedAt: isString(p.updatedAt) ? p.updatedAt : now,
    lastRunAt: isString(p.lastRunAt) ? p.lastRunAt : null,
    runCount: typeof p.runCount === 'number' && Number.isFinite(p.runCount) ? p.runCount : 0
  }
}

function sanitizeRuntime(raw: unknown): RuntimeRecord | null {
  if (!raw || typeof raw !== 'object') return null
  const r = raw as Record<string, unknown>
  if (!isString(r.projectId) || typeof r.pid !== 'number' || !isString(r.command)) return null
  return {
    projectId: r.projectId,
    pid: r.pid,
    startedAt: typeof r.startedAt === 'number' ? r.startedAt : Date.now(),
    command: r.command,
    logPath: isString(r.logPath) ? r.logPath : '',
    adopted: Boolean(r.adopted)
  }
}

/** Throws on anything that is not a plausible data file, so the caller can set it aside. */
export function parseStoredData(raw: string): StoredData {
  const parsed: unknown = JSON.parse(raw)
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error('Data file is not an object.')
  }
  const doc = parsed as Record<string, unknown>
  const projects = Array.isArray(doc.projects)
    ? doc.projects.map(sanitizeProject).filter((p): p is StoredProject => p !== null)
    : []
  const runtimes = Array.isArray(doc.runtimes)
    ? doc.runtimes.map(sanitizeRuntime).filter((r): r is RuntimeRecord => r !== null)
    : []
  const settings =
    doc.settings && typeof doc.settings === 'object' ? (doc.settings as Partial<AppSettings>) : {}
  return { version: FILE_VERSION, settings, projects, runtimes }
}

function toProject(p: StoredProject): Project {
  return { ...p }
}

const RETRYABLE = new Set(['EPERM', 'EBUSY', 'EACCES'])
const sleep = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms))

export class FileStore {
  private data: StoredData = emptyData()
  private writeChain: Promise<void> = Promise.resolve()
  readonly file: string

  constructor(file: string) {
    this.file = file
  }

  /** Reads the file (creating it if missing). An unreadable file is kept for recovery and replaced. */
  async load(): Promise<void> {
    await fs.promises.mkdir(path.dirname(this.file), { recursive: true })
    let raw: string | null = null
    try {
      raw = await fs.promises.readFile(this.file, 'utf8')
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error
    }

    if (raw === null) {
      this.data = emptyData()
      await this.save()
      return
    }

    try {
      this.data = parseStoredData(raw)
    } catch {
      const backup = `${this.file.replace(/\.json$/i, '')}.corrupt-${Date.now()}.json`
      await fs.promises.rename(this.file, backup)
      this.data = emptyData()
      await this.save()
    }
  }

  /** Resolves once every queued write has reached the disk. */
  async flush(): Promise<void> {
    await this.writeChain
  }

  private save(): Promise<void> {
    const snapshot = JSON.stringify(this.data, null, 2)
    const task = this.writeChain.then(async () => {
      const tmp = `${this.file}.${process.pid}.tmp`
      await fs.promises.writeFile(tmp, snapshot, 'utf8')
      for (let attempt = 0; ; attempt += 1) {
        try {
          await fs.promises.rename(tmp, this.file)
          return
        } catch (error) {
          const code = (error as NodeJS.ErrnoException).code ?? ''
          if (attempt >= 4 || !RETRYABLE.has(code)) throw error
          await sleep(40 * (attempt + 1)) // antivirus and indexers briefly hold files on Windows
        }
      }
    })
    this.writeChain = task.catch(() => undefined)
    return task
  }

  // ── projects ──────────────────────────────────────────────────────────
  listProjects(): Project[] {
    return [...this.data.projects]
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id))
      .map(toProject)
  }

  getProject(id: string): Project | null {
    const found = this.data.projects.find((p) => p.id === id)
    return found ? toProject(found) : null
  }

  async createProject(input: ProjectInput): Promise<Project> {
    const now = new Date().toISOString()
    const project: StoredProject = {
      ...input,
      id: randomBytes(12).toString('hex'),
      createdAt: now,
      updatedAt: now,
      lastRunAt: null,
      runCount: 0
    }
    this.data.projects.push(project)
    await this.save()
    return toProject(project)
  }

  async updateProject(id: string, input: ProjectInput): Promise<Project> {
    const index = this.data.projects.findIndex((p) => p.id === id)
    if (index < 0) throw new Error('Project not found.')
    const next: StoredProject = {
      ...this.data.projects[index],
      ...input,
      updatedAt: new Date().toISOString()
    }
    this.data.projects[index] = next
    await this.save()
    return toProject(next)
  }

  async removeProject(id: string): Promise<void> {
    this.data.projects = this.data.projects.filter((p) => p.id !== id)
    this.data.runtimes = this.data.runtimes.filter((r) => r.projectId !== id)
    await this.save()
  }

  async markProjectStarted(id: string): Promise<void> {
    const project = this.data.projects.find((p) => p.id === id)
    if (!project) return
    project.lastRunAt = new Date().toISOString()
    project.runCount += 1
    await this.save()
  }

  // ── settings ──────────────────────────────────────────────────────────
  getSettings(): AppSettings {
    return normalizeSettings(this.data.settings)
  }

  async updateSettings(patch: Partial<AppSettings>): Promise<AppSettings> {
    this.data.settings = { ...this.data.settings, ...patch }
    await this.save()
    return this.getSettings()
  }

  // ── runtime records (best effort, like the MongoDB layer) ─────────────
  listRuntimeRecords(): RuntimeRecord[] {
    return this.data.runtimes.map((r) => ({ ...r }))
  }

  async saveRuntimeRecord(record: RuntimeRecord): Promise<void> {
    const index = this.data.runtimes.findIndex((r) => r.projectId === record.projectId)
    if (index >= 0) this.data.runtimes[index] = { ...record }
    else this.data.runtimes.push({ ...record })
    await this.save()
  }

  async deleteRuntimeRecord(projectId: string): Promise<void> {
    const before = this.data.runtimes.length
    this.data.runtimes = this.data.runtimes.filter((r) => r.projectId !== projectId)
    if (this.data.runtimes.length !== before) await this.save()
  }
}
