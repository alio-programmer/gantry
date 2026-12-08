export type PackageManager = 'npm' | 'pnpm' | 'yarn' | 'bun'

export type RuntimeStatus = 'stopped' | 'starting' | 'running' | 'stopping' | 'error'

export interface Project {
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

export interface ProjectInput {
  name: string
  path: string
  packageManager: PackageManager
  script: string | null
  command: string
  port: number | null
  url: string
  autoOpen: boolean
}

export interface Runtime {
  projectId: string
  status: RuntimeStatus
  alive: boolean
  pid: number | null
  startedAt: number | null
  readyAt: number | null
  error: string | null
  adopted: boolean
}

export interface RuntimeRecord {
  projectId: string
  pid: number
  startedAt: number
  command: string
  logPath: string
  adopted: boolean
}

export type LogStream = 'output' | 'system'

export interface LogLine {
  seq: number
  ts: number
  stream: LogStream
  text: string
}

export interface WindowBounds {
  x: number
  y: number
}

export interface AppSettings {
  hotkey: string
  hotkeyEnabled: boolean
  launchOnLogin: boolean
  autoOpenBrowser: boolean
  notifyOnReady: boolean
  startCollapsed: boolean
  windowBounds: WindowBounds | null
}

export type DbStatus = 'connecting' | 'connected' | 'error'

/** Where projects and settings live: a local MongoDB, or a JSON file in the app's data folder. */
export type StorageKind = 'mongo' | 'file'

export interface DbState {
  kind: StorageKind
  status: DbStatus
  /** mongo: the connection URI. file: the path of the data file. */
  uri: string
  /** mongo: the database name. file: empty. */
  database: string
  error: string | null
}

export interface AppInfo {
  name: string
  version: string
  platform: string
  isPackaged: boolean
  /** True when running as a Microsoft Store (MSIX) package. */
  isStore: boolean
}

export interface Bootstrap {
  projects: Project[]
  runtimes: Runtime[]
  settings: AppSettings
  db: DbState
  app: AppInfo
  collapsed: boolean
  hotkeyRegistered: boolean
  hotkeyError: string | null
}

export type DetectionSource =
  | 'script-flag'
  | 'config-file'
  | 'env-file'
  | 'framework-default'
  | null

export interface DetectionResult {
  ok: boolean
  folder: string
  error: string | null
  name: string | null
  packageName: string | null
  packageManager: PackageManager | null
  scripts: Record<string, string>
  script: string | null
  command: string | null
  port: number | null
  portSource: string | null
  url: string | null
  framework: string | null
  warnings: string[]
}

export type StartErrorCode =
  | 'ALREADY_RUNNING'
  | 'PORT_IN_USE'
  | 'NOT_FOUND'
  | 'INVALID'
  | 'SPAWN_FAILED'
  /** The package manager (or node) the command starts with is not on PATH. */
  | 'TOOL_MISSING'

export interface StartResult {
  ok: boolean
  error?: string
  code?: StartErrorCode
  url?: string
  projectId?: string
  projectName?: string
}

export interface IpcResult {
  ok: boolean
  error?: string
}

export interface HotkeyResult {
  ok: boolean
  error?: string
  settings: AppSettings
  hotkeyRegistered: boolean
}

export interface ToastPayload {
  kind: 'info' | 'success' | 'error'
  message: string
  detail?: string
  projectId?: string
}

export type AppViewName = 'settings' | 'logs'

export interface StarterApi {
  bootstrap: () => Promise<Bootstrap>
  projects: {
    list: () => Promise<Project[]>
    create: (input: ProjectInput) => Promise<Project>
    update: (id: string, input: ProjectInput) => Promise<Project>
    remove: (id: string) => Promise<void>
    start: (id: string) => Promise<StartResult>
    stop: (id: string) => Promise<IpcResult>
    startAll: () => Promise<StartResult[]>
    stopAll: () => Promise<IpcResult[]>
    open: (url: string) => Promise<void>
    reveal: (id: string) => Promise<void>
    detect: (folder: string) => Promise<DetectionResult>
    pickFolder: () => Promise<DetectionResult | null>
    logs: (id: string) => Promise<LogLine[]>
    clearLogs: (id: string) => Promise<void>
  }
  settings: {
    update: (patch: Partial<Omit<AppSettings, 'windowBounds'>>) => Promise<AppSettings>
    setHotkey: (hotkey: string, enabled: boolean) => Promise<HotkeyResult>
    suspendHotkey: () => Promise<void>
    resumeHotkey: () => Promise<void>
  }
  window: {
    setCollapsed: (collapsed: boolean) => Promise<void>
    hide: () => Promise<void>
    show: () => Promise<void>
  }
  db: {
    retry: () => Promise<DbState>
  }
  app: {
    /** Opens Windows Settings > Apps > Startup (Store builds cannot register a login item themselves). */
    openStartupSettings: () => Promise<void>
  }
  clipboard: {
    write: (text: string) => Promise<void>
  }
  events: {
    onProjects: (cb: (projects: Project[]) => void) => () => void
    onRuntime: (cb: (runtime: Runtime) => void) => () => void
    onRuntimeSnapshot: (cb: (runtimes: Runtime[]) => void) => () => void
    onLogs: (cb: (payload: { projectId: string; lines: LogLine[] }) => void) => () => void
    onSettings: (cb: (settings: AppSettings) => void) => () => void
    onDb: (cb: (state: DbState) => void) => () => void
    onToast: (cb: (toast: ToastPayload) => void) => () => void
    onCollapsed: (cb: (collapsed: boolean) => void) => () => void
    onNavigate: (cb: (view: AppViewName, projectId?: string) => void) => () => void
  }
}
