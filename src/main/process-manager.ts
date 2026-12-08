import { spawn, type ChildProcess } from 'node:child_process'
import { EventEmitter } from 'node:events'
import fs from 'node:fs'
import net from 'node:net'
import path from 'node:path'
import { StringDecoder } from 'node:string_decoder'
import type {
  IpcResult,
  LogLine,
  LogStream,
  Project,
  Runtime,
  RuntimeRecord,
  RuntimeStatus,
  StartResult
} from '@shared/types'
import { checkedToolOf, defaultToolFinder, missingToolNotice, type ToolFinder } from './toolchain'

const MAX_LOG_LINES = 1500
const READ_TAIL_BYTES = 96 * 1024
const MAX_DRAIN_BYTES = 64 * 1024

export interface RuntimeStore {
  save: (record: RuntimeRecord) => Promise<void>
  remove: (projectId: string) => Promise<void>
}

export interface ProcessManagerOptions {
  logDir: string
  store?: RuntimeStore
  readyTimeoutMs?: number
  portPollMs?: number
  logPollMs?: number
  /** Finds a command on PATH. Tests replace it so they never depend on what is installed. */
  findTool?: ToolFinder
}

interface LogEntry {
  project: Project
  status: RuntimeStatus
  alive: boolean
  pid: number | null
  child: ChildProcess | null
  startedAt: number | null
  readyAt: number | null
  error: string | null
  adopted: boolean
  stopRequested: boolean
  timedOut: boolean
  finalized: boolean
  logPath: string
  logFd: number | null
  logPos: number
  logTimer: NodeJS.Timeout | null
  portTimer: NodeJS.Timeout | null
  readyTimer: NodeJS.Timeout | null
  livenessTimer: NodeJS.Timeout | null
  decoder: StringDecoder
  partial: string
  probing: boolean
}

const ANSI_PATTERN =
  /[\u001b\u009b](?:\][^\u0007]*(?:\u0007|\u001b\\)|[[\]()#;?]*(?:[0-9]{1,4}(?:;[0-9]{0,4})*)?[0-9A-ORZcf-nqry=><])/g

export function stripAnsi(value: string): string {
  return value.replace(ANSI_PATTERN, '')
}

export function isProcessAlive(pid: number): boolean {
  try {
    process.kill(pid, 0)
    return true
  } catch (error) {
    return (error as NodeJS.ErrnoException).code === 'EPERM'
  }
}

/**
 * POSIX only. A server is spawned detached, so it leads its own process group and `-pid` reaches
 * every process it started (npm, the shell, node, a bundler's workers).
 */
function signalGroup(pid: number, signal: NodeJS.Signals): void {
  try {
    process.kill(-pid, signal)
  } catch {
    try {
      process.kill(pid, signal)
    } catch {
      // already gone
    }
  }
}

/** POSIX only. True while any process in the group led by `pid` is still running. */
export function isGroupAlive(pid: number): boolean {
  try {
    process.kill(-pid, 0)
    return true
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'EPERM') return true
    // No such group: the pid may still be running if it never led one.
    return isProcessAlive(pid)
  }
}

function connectOnce(host: string, port: number, timeoutMs = 450): Promise<boolean> {
  return new Promise((resolve) => {
    const socket = new net.Socket()
    let settled = false
    const finish = (result: boolean): void => {
      if (settled) return
      settled = true
      socket.destroy()
      resolve(result)
    }
    socket.setTimeout(timeoutMs)
    socket.once('connect', () => finish(true))
    socket.once('timeout', () => finish(false))
    socket.once('error', () => finish(false))
    try {
      socket.connect({ host, port })
    } catch {
      finish(false)
    }
  })
}

export async function isPortOpen(port: number): Promise<boolean> {
  if (await connectOnce('127.0.0.1', port)) return true
  return connectOnce('::1', port)
}

function appendLogLine(logPath: string, text: string): void {
  try {
    fs.appendFileSync(logPath, `[starter] ${text}\n`, 'utf8')
  } catch {
    // Logging must never take down the launcher.
  }
}

function appendToEntry(entry: LogEntry, text: string): void {
  appendLogLine(entry.logPath, text)
}

function cleanOutputLine(raw: string): { text: string; stream: LogStream } | null {
  const stripped = stripAnsi(raw).replace(/\u0000/g, '').replace(/\r/g, '').trimEnd()
  if (!stripped.trim()) return null
  if (stripped.startsWith('[starter] ')) {
    return { text: stripped.slice('[starter] '.length), stream: 'system' }
  }
  return { text: stripped, stream: 'output' }
}

export class ProcessManager extends EventEmitter {
  private entries = new Map<string, LogEntry>()
  private histories = new Map<string, LogLine[]>()
  private seq = 0
  private readonly logDir: string
  private readonly store?: RuntimeStore
  private readonly readyTimeoutMs: number
  private readonly portPollMs: number
  private readonly logPollMs: number
  private readonly findTool: ToolFinder

  constructor(options: ProcessManagerOptions) {
    super()
    this.logDir = options.logDir
    this.store = options.store
    this.readyTimeoutMs = options.readyTimeoutMs ?? 120_000
    this.portPollMs = options.portPollMs ?? 500
    this.logPollMs = options.logPollMs ?? 250
    this.findTool = options.findTool ?? defaultToolFinder
  }

  logPathFor(projectId: string): string {
    return path.join(this.logDir, `${projectId}.log`)
  }

  private defaultRuntime(projectId: string): Runtime {
    return {
      projectId,
      status: 'stopped',
      alive: false,
      pid: null,
      startedAt: null,
      readyAt: null,
      error: null,
      adopted: false
    }
  }

  private runtimeOf(entry: LogEntry): Runtime {
    return {
      projectId: entry.project.id,
      status: entry.status,
      alive: entry.alive,
      pid: entry.pid,
      startedAt: entry.startedAt,
      readyAt: entry.readyAt,
      error: entry.error,
      adopted: entry.adopted
    }
  }

  getRuntime(projectId: string): Runtime {
    const entry = this.entries.get(projectId)
    return entry ? this.runtimeOf(entry) : this.defaultRuntime(projectId)
  }

  snapshot(projects: Project[]): Runtime[] {
    return projects.map((project) => this.getRuntime(project.id))
  }

  liveCount(): number {
    let count = 0
    for (const entry of this.entries.values()) if (entry.alive) count += 1
    return count
  }

  runningCount(): number {
    let count = 0
    for (const entry of this.entries.values()) if (entry.status === 'running') count += 1
    return count
  }

  private emitRuntime(entry: LogEntry): void {
    this.emit('runtime', this.runtimeOf(entry))
  }

  updateProject(project: Project): void {
    const entry = this.entries.get(project.id)
    if (entry) entry.project = project
  }

  forget(projectId: string): void {
    const entry = this.entries.get(projectId)
    if (entry) this.disposeEntry(entry)
    this.entries.delete(projectId)
    this.histories.delete(projectId)
  }

  async start(project: Project): Promise<StartResult> {
    const existing = this.entries.get(project.id)
    if (existing?.alive) {
      return {
        ok: false,
        code: 'ALREADY_RUNNING',
        error: `${project.name} is already running.`
      }
    }

    try {
      const stat = fs.statSync(project.path)
      if (!stat.isDirectory()) {
        return { ok: false, code: 'NOT_FOUND', error: 'The project folder is not a directory.' }
      }
    } catch {
      return {
        ok: false,
        code: 'NOT_FOUND',
        error: `Folder not found: ${project.path}`
      }
    }

    if (project.port != null && (await isPortOpen(project.port))) {
      return {
        ok: false,
        code: 'PORT_IN_USE',
        error: `Port ${project.port} is already in use.`,
        url: project.url
      }
    }

    try {
      fs.mkdirSync(this.logDir, { recursive: true })
    } catch {
      // start will surface a spawn failure if the folder is unusable
    }

    const logPath = this.logPathFor(project.id)
    try {
      fs.writeFileSync(logPath, `[starter] ${project.command}\n`, 'utf8')
    } catch {
      // ignore log file issues
    }

    const entry: LogEntry = {
      project,
      status: 'starting',
      alive: true,
      pid: null,
      child: null,
      startedAt: Date.now(),
      readyAt: null,
      error: null,
      adopted: false,
      stopRequested: false,
      timedOut: false,
      finalized: false,
      logPath,
      logFd: null,
      logPos: 0,
      logTimer: null,
      portTimer: null,
      readyTimer: null,
      livenessTimer: null,
      decoder: new StringDecoder('utf8'),
      partial: '',
      probing: false
    }

    this.entries.set(project.id, entry)
    this.histories.set(project.id, [])

    // A missing Node.js (or package manager) is the likeliest first-run failure, and the shell's own
    // message for it is cryptic and localised. Say so plainly instead of starting a doomed process.
    // The row goes straight to the error state, so it never flashes "starting".
    const missingTool = checkedToolOf(project.command)
    if (missingTool && !this.findTool(missingTool, project.path)) {
      const notice = missingToolNotice(missingTool)
      this.beginLogTail(entry)
      for (const line of notice.details) appendLogLine(logPath, line)
      this.finalizeError(entry, notice.summary)
      return { ok: false, code: 'TOOL_MISSING', error: notice.summary }
    }

    this.emitRuntime(entry)

    let stdioFd: number | null = null
    try {
      stdioFd = fs.openSync(logPath, 'a')
      const child = spawn(project.command, {
        cwd: project.path,
        shell: true,
        // Windows loses the child's stdout when a detached shell is used, so
        // only detach on POSIX where the process group is needed for stopping.
        detached: process.platform !== 'win32',
        windowsHide: true,
        stdio: ['ignore', stdioFd, stdioFd],
        env: {
          ...process.env,
          NO_COLOR: '1',
          FORCE_COLOR: '0',
          TERM: 'dumb'
        }
      })
      entry.child = child
      entry.pid = child.pid ?? null

      if (!child.pid) {
        this.finalizeError(entry, 'The server could not be started.')
      } else {
        appendLogLine(logPath, `Started ${project.command}`)
        this.beginLogTail(entry)
        this.startReadinessWatch(entry)
        void this.store
          ?.save({
            projectId: project.id,
            pid: child.pid,
            startedAt: entry.startedAt ?? Date.now(),
            command: project.command,
            logPath,
            adopted: false
          })
          .catch(() => undefined)
      }

      child.once('error', (error) => {
        this.finalizeError(entry, `Could not start the server: ${error.message}`)
      })
      child.once('exit', (code, signal) => {
        this.handleExit(entry, code, signal)
      })
      child.unref()

      if (!child.pid) {
        return {
          ok: false,
          code: 'SPAWN_FAILED',
          error: 'The server could not be started. Check the launch command.'
        }
      }
      return { ok: true }
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error)
      this.finalizeError(entry, `Could not start the server: ${message}`)
      return { ok: false, code: 'SPAWN_FAILED', error: message }
    } finally {
      if (stdioFd != null) {
        try {
          fs.closeSync(stdioFd)
        } catch {
          // ignore
        }
      }
    }
  }

  private startReadinessWatch(entry: LogEntry): void {
    const { project } = entry
    if (project.port == null) {
      entry.readyTimer = setTimeout(() => {
        if (entry.alive && !entry.stopRequested && entry.status === 'starting') {
          this.markReady(entry)
        }
      }, 1200)
      return
    }

    const deadline = Date.now() + this.readyTimeoutMs
    entry.portTimer = setInterval(() => {
      if (!entry.alive || entry.stopRequested || entry.status === 'running') return
      if (entry.probing) return
      entry.probing = true
      void isPortOpen(project.port as number)
        .then((open) => {
          if (!entry.alive || entry.stopRequested) return
          if (open) {
            this.markReady(entry)
            return
          }
          if (!entry.timedOut && Date.now() > deadline) {
            entry.timedOut = true
            entry.status = 'error'
            entry.error = `No response on port ${project.port} after 2 minutes. Check the logs.`
            this.emitRuntime(entry)
          }
        })
        .finally(() => {
          entry.probing = false
        })
    }, this.portPollMs)
  }

  private markReady(entry: LogEntry): void {
    if (!entry.alive || entry.stopRequested) return
    entry.status = 'running'
    entry.readyAt = Date.now()
    entry.error = null
    this.clearReadinessTimers(entry)
    const elapsed = entry.startedAt
      ? Math.max(0, Math.round((entry.readyAt - entry.startedAt) / 100) / 10)
      : 0
    appendToEntry(
      entry,
      entry.project.port
        ? `Ready on ${entry.project.url} (${elapsed}s)`
        : 'Process is running.'
    )
    this.emitRuntime(entry)
    if (!entry.adopted) this.emit('ready', entry.project)
  }

  private clearReadinessTimers(entry: LogEntry): void {
    if (entry.portTimer) {
      clearInterval(entry.portTimer)
      entry.portTimer = null
    }
    if (entry.readyTimer) {
      clearTimeout(entry.readyTimer)
      entry.readyTimer = null
    }
  }

  private handleExit(entry: LogEntry, code: number | null, signal: NodeJS.Signals | null): void {
    if (entry.finalized) return
    const wasStopping = entry.stopRequested
    const failed = !wasStopping && (code !== 0 || signal != null)
    const message = failed
      ? signal
        ? `Server stopped after signal ${signal}.`
        : `Server exited with code ${code ?? 'unknown'}.`
      : null

    if (wasStopping) {
      this.finalize(entry, 'stopped', null, 'Stopped')
    } else if (failed) {
      this.finalize(entry, 'error', message ?? 'The server exited.', message ?? 'The server exited.')
      this.emit('failed', entry.project, message)
    } else {
      this.finalize(entry, 'stopped', null, 'Server exited cleanly')
    }
  }

  private finalizeError(entry: LogEntry, message: string): void {
    if (entry.finalized) return
    this.finalize(entry, 'error', message, message)
    this.emit('failed', entry.project, message)
  }

  private finalize(
    entry: LogEntry,
    status: 'stopped' | 'error',
    error: string | null,
    logMessage: string
  ): void {
    if (entry.finalized) return
    entry.finalized = true
    entry.alive = false
    entry.pid = null
    entry.child = null
    entry.status = status
    entry.error = error
    this.clearReadinessTimers(entry)
    if (entry.readyTimer) {
      clearTimeout(entry.readyTimer)
      entry.readyTimer = null
    }
    if (entry.livenessTimer) {
      clearInterval(entry.livenessTimer)
      entry.livenessTimer = null
    }
    appendToEntry(entry, logMessage)
    this.emitRuntime(entry)
    void this.store?.remove(entry.project.id).catch(() => undefined)

    setTimeout(() => {
      this.drainLogs(entry, true)
      if (entry.logTimer) {
        clearInterval(entry.logTimer)
        entry.logTimer = null
      }
      try {
        if (entry.logFd != null) fs.closeSync(entry.logFd)
      } catch {
        // ignore
      }
      entry.logFd = null
    }, 150)
  }

  private beginLogTail(entry: LogEntry): void {
    try {
      entry.logFd = fs.openSync(entry.logPath, 'r')
    } catch {
      entry.logFd = null
      return
    }
    this.primeLogs(entry)
    this.drainLogs(entry)
    if (entry.logTimer) clearInterval(entry.logTimer)
    entry.logTimer = setInterval(() => this.drainLogs(entry), this.logPollMs)
  }

  private primeLogs(entry: LogEntry): void {
    if (entry.logFd == null) return
    try {
      const stat = fs.fstatSync(entry.logFd)
      if (stat.size <= 0) return
      const start = Math.max(0, stat.size - READ_TAIL_BYTES)
      const length = stat.size - start
      const buffer = Buffer.allocUnsafe(length)
      const bytes = fs.readSync(entry.logFd, buffer, 0, length, start)
      if (bytes <= 0) return
      let text = buffer.subarray(0, bytes).toString('utf8')
      entry.logPos = start + bytes
      if (start > 0) {
        const firstBreak = text.indexOf('\n')
        if (firstBreak >= 0) text = text.slice(firstBreak + 1)
      }
      const lines = text.split(/\r?\n/)
      const tail = lines.pop() ?? ''
      entry.partial = start === 0 ? tail : ''
      const parsed: LogLine[] = []
      for (const raw of lines) {
        const cleaned = cleanOutputLine(raw)
        if (cleaned) parsed.push(this.makeLine(cleaned.text, cleaned.stream))
      }
      this.appendHistory(entry.project.id, parsed)
    } catch {
      // ignore unreadable logs
    }
  }

  private drainLogs(entry: LogEntry, flushPartial = false): void {
    if (entry.logFd == null) return
    const collected: LogLine[] = []
    try {
      for (let index = 0; index < 4; index += 1) {
        const stat = fs.fstatSync(entry.logFd)
        if (stat.size < entry.logPos) entry.logPos = 0
        const remaining = stat.size - entry.logPos
        if (remaining <= 0) break
        const length = Math.min(MAX_DRAIN_BYTES, remaining)
        const buffer = Buffer.allocUnsafe(length)
        const bytes = fs.readSync(entry.logFd, buffer, 0, length, entry.logPos)
        if (bytes <= 0) break
        entry.logPos += bytes
        const text = entry.decoder.write(buffer.subarray(0, bytes))
        entry.partial += text
        const lines = entry.partial.split(/\r?\n/)
        entry.partial = lines.pop() ?? ''
        for (const raw of lines) {
          const cleaned = cleanOutputLine(raw)
          if (cleaned) collected.push(this.makeLine(cleaned.text, cleaned.stream))
        }
      }
      if (flushPartial && entry.partial.trim()) {
        const cleaned = cleanOutputLine(entry.partial)
        if (cleaned) collected.push(this.makeLine(cleaned.text, cleaned.stream))
        entry.partial = ''
      }
    } catch {
      // ignore read failures
    }
    if (collected.length) this.appendHistory(entry.project.id, collected)
  }

  private makeLine(text: string, stream: LogStream): LogLine {
    this.seq += 1
    return { seq: this.seq, ts: Date.now(), stream, text }
  }

  private appendHistory(projectId: string, lines: LogLine[]): void {
    if (!lines.length) return
    const history = this.histories.get(projectId) ?? []
    history.push(...lines)
    if (history.length > MAX_LOG_LINES) history.splice(0, history.length - MAX_LOG_LINES)
    this.histories.set(projectId, history)
    this.emit('logs', { projectId, lines })
  }

  async logs(projectId: string): Promise<LogLine[]> {
    const history = this.histories.get(projectId)
    if (history) return [...history]
    const lines = await this.readLogTail(this.logPathFor(projectId))
    if (lines.length) this.histories.set(projectId, lines)
    return lines
  }

  private async readLogTail(logPath: string): Promise<LogLine[]> {
    try {
      const stat = await fs.promises.stat(logPath)
      if (stat.size <= 0) return []
      const start = Math.max(0, stat.size - READ_TAIL_BYTES)
      const length = stat.size - start
      const handle = await fs.promises.open(logPath, 'r')
      const buffer = Buffer.allocUnsafe(length)
      const result = await handle.read(buffer, 0, length, start)
      await handle.close()
      let text = buffer.subarray(0, result.bytesRead).toString('utf8')
      if (start > 0) {
        const firstBreak = text.indexOf('\n')
        if (firstBreak >= 0) text = text.slice(firstBreak + 1)
      }
      const lines = text.split(/\r?\n/)
      const parsed: LogLine[] = []
      for (const raw of lines) {
        const cleaned = cleanOutputLine(raw)
        if (cleaned) parsed.push(this.makeLine(cleaned.text, cleaned.stream))
      }
      return parsed.slice(-600)
    } catch {
      return []
    }
  }

  async clearLogs(projectId: string): Promise<void> {
    this.histories.set(projectId, [])
    const entry = this.entries.get(projectId)
    if (!entry?.alive) {
      try {
        await fs.promises.writeFile(this.logPathFor(projectId), '', 'utf8')
      } catch {
        // ignore
      }
    }
  }

  private async killTree(pid: number): Promise<void> {
    if (process.platform === 'win32') {
      await new Promise<void>((resolve) => {
        const killer = spawn('taskkill', ['/pid', String(pid), '/T', '/F'], {
          windowsHide: true,
          stdio: 'ignore'
        })
        killer.once('exit', () => resolve())
        killer.once('error', () => resolve())
      })
      return
    }
    signalGroup(pid, 'SIGTERM')
  }

  /**
   * Waits for the server to end. On POSIX that means the whole process group, so a child that
   * outlives its shell (and keeps the port) is not mistaken for a clean stop.
   */
  private async waitForPidExit(pid: number, timeoutMs: number): Promise<boolean> {
    const alive = process.platform === 'win32' ? isProcessAlive : isGroupAlive
    const deadline = Date.now() + timeoutMs
    while (Date.now() < deadline) {
      if (!alive(pid)) return true
      await new Promise((resolve) => setTimeout(resolve, 200))
    }
    return !alive(pid)
  }

  async stop(projectId: string): Promise<IpcResult> {
    const entry = this.entries.get(projectId)
    if (!entry) return { ok: true }
    if (!entry.alive) {
      entry.status = entry.status === 'error' ? 'stopped' : entry.status
      return { ok: true }
    }

    entry.stopRequested = true
    entry.status = 'stopping'
    this.clearReadinessTimers(entry)
    this.emitRuntime(entry)
    const pid = entry.pid
    if (!pid) {
      this.finalize(entry, 'stopped', null, 'Stopped')
      return { ok: true }
    }

    await this.killTree(pid)
    const windows = process.platform === 'win32'
    let exited = await this.waitForPidExit(pid, windows ? 5000 : 3000)
    if (!exited && !windows) {
      // A server that ignores SIGTERM, or hangs while shutting down, is killed outright, as
      // taskkill /F does on Windows.
      signalGroup(pid, 'SIGKILL')
      exited = await this.waitForPidExit(pid, 2000)
    }
    if (!exited) {
      entry.status = 'error'
      entry.error = `Couldn't stop process ${pid}. It may still be running.`
      this.emitRuntime(entry)
      return { ok: false, error: entry.error }
    }

    if (!entry.finalized) this.finalize(entry, 'stopped', null, 'Stopped')
    entry.stopRequested = false
    return { ok: true }
  }

  async stopAll(): Promise<IpcResult[]> {
    const alive = [...this.entries.values()].filter((entry) => entry.alive)
    // All at once. Quitting waits at most 4 seconds for this, and on macOS a server that ignores
    // SIGTERM takes 3 of them before it is killed: one at a time, the next could outlive Gantry.
    return Promise.all(alive.map((entry) => this.stop(entry.project.id)))
  }

  async restore(projects: Project[], records: RuntimeRecord[]): Promise<Runtime[]> {
    const restored: Runtime[] = []
    for (const record of records) {
      const project = projects.find((candidate) => candidate.id === record.projectId)
      if (!project) {
        await this.store?.remove(record.projectId)
        continue
      }
      if (this.entries.get(project.id)?.alive) continue
      if (!isProcessAlive(record.pid) || record.startedAt > Date.now() + 60_000) {
        await this.store?.remove(project.id)
        continue
      }
      if (project.port != null && !(await isPortOpen(project.port))) {
        await this.store?.remove(project.id)
        continue
      }

      const entry: LogEntry = {
        project,
        status: 'running',
        alive: true,
        pid: record.pid,
        child: null,
        startedAt: record.startedAt,
        readyAt: record.startedAt,
        error: null,
        adopted: true,
        stopRequested: false,
        timedOut: false,
        finalized: false,
        logPath: record.logPath || this.logPathFor(project.id),
        logFd: null,
        logPos: 0,
        logTimer: null,
        portTimer: null,
        readyTimer: null,
        livenessTimer: null,
        decoder: new StringDecoder('utf8'),
        partial: '',
        probing: false
      }
      this.entries.set(project.id, entry)
      this.beginLogTail(entry)
      entry.livenessTimer = setInterval(() => {
        if (!entry.alive) {
          if (entry.livenessTimer) clearInterval(entry.livenessTimer)
          entry.livenessTimer = null
          return
        }
        if (!entry.pid || !isProcessAlive(entry.pid)) {
          if (entry.stopRequested) {
            this.finalize(entry, 'stopped', null, 'Stopped')
          } else {
            this.finalize(entry, 'error', 'The server process ended.', 'The server process ended.')
            this.emit('failed', entry.project, 'The server process ended.')
          }
        }
      }, 2500)
      this.emitRuntime(entry)
      restored.push(this.runtimeOf(entry))
    }
    return restored
  }

  private disposeEntry(entry: LogEntry): void {
    this.clearReadinessTimers(entry)
    if (entry.livenessTimer) {
      clearInterval(entry.livenessTimer)
      entry.livenessTimer = null
    }
    if (entry.logTimer) {
      clearInterval(entry.logTimer)
      entry.logTimer = null
    }
    try {
      if (entry.logFd != null) fs.closeSync(entry.logFd)
    } catch {
      // ignore
    }
    entry.logFd = null
    void this.store?.remove(entry.project.id).catch(() => undefined)
  }
}
