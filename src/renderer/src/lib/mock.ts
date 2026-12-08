import type {
  AppSettings,
  AppViewName,
  Bootstrap,
  DbState,
  DetectionResult,
  IpcResult,
  LogLine,
  LogStream,
  Project,
  ProjectInput,
  Runtime,
  RuntimeStatus,
  StartResult,
  StarterApi,
  ToastPayload
} from '@shared/types'

type Listener<T> = (payload: T) => void

function emitter<T>() {
  const listeners = new Set<Listener<T>>()
  return {
    subscribe(listener: Listener<T>): () => void {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    emit(payload: T): void {
      for (const listener of listeners) listener(payload)
    }
  }
}

function basename(folder: string): string {
  const parts = folder.replace(/[\\/]+$/, '').split(/[\\/]/)
  return parts[parts.length - 1] || 'New project'
}

function makeDetection(folder: string): DetectionResult {
  const name = basename(folder)
  const lower = name.toLowerCase()
  const isVite = lower.includes('notes') || lower.includes('vite')
  const port = isVite ? 5173 : 3000
  return {
    ok: true,
    folder,
    error: null,
    name,
    packageName: lower.replace(/\s+/g, '-'),
    packageManager: 'npm',
    scripts: { dev: isVite ? 'vite' : 'next dev', build: 'next build', start: 'next start' },
    script: 'dev',
    command: 'npm run dev',
    port,
    portSource: isVite ? 'Vite default' : 'Next.js default',
    url: `http://localhost:${port}`,
    framework: isVite ? 'Vite' : 'Next.js',
    warnings: []
  }
}

export function createMockApi(demoState = '1'): StarterApi {
  const now = Date.now()
  const empty = demoState === 'empty'
  const failed = demoState === 'failed'
  // ?demo=mac previews the packaged Mac app: menu-bar wording, ⌃⌥⌘ key labels, Mac paths and
  // local file storage.
  const mac = demoState === 'mac'
  const projectPath = (windowsPath: string): string =>
    mac ? `/Users/you/Projects/${windowsPath.split('\\').pop()}` : windowsPath

  let seq = 0
  const line = (stream: LogStream, text: string, ts = now): LogLine => {
    seq += 1
    return { seq, ts, stream, text }
  }

  const settings: AppSettings = {
    hotkey: mac ? 'Control+Alt+Command+Space' : 'Control+Alt+Space',
    hotkeyEnabled: true,
    launchOnLogin: false,
    autoOpenBrowser: true,
    notifyOnReady: true,
    startCollapsed: false,
    windowBounds: null
  }

  const logs: Record<string, LogLine[]> = {
    p1: [
      line('system', 'npm run dev', now - 12 * 60_000),
      line('output', '> bug-board@0.1.0 dev', now - 12 * 60_000 + 120),
      line('output', '> next dev', now - 12 * 60_000 + 144),
      line('output', ''),
      line('output', '  ▲ Next.js 16.4.6', now - 12 * 60_000 + 1600),
      line('output', '  - Local:        http://localhost:3000', now - 12 * 60_000 + 1610),
      line('output', '  - Environments: .env.local', now - 12 * 60_000 + 1612),
      line('output', ''),
      line('output', ' ✓ Ready in 1.4s', now - 12 * 60_000 + 1700),
      line('system', 'Ready on http://localhost:3000 (1.7s)', now - 12 * 60_000 + 1700),
      line('output', ' GET / 200 in 184ms', now - 11 * 60_000),
      line('output', ' GET /api/bugs 200 in 42ms', now - 10 * 60_000),
      line('output', ' POST /api/bugs 201 in 19ms', now - 8 * 60_000),
      line('output', ' GET /api/bugs/bug_8f2 200 in 31ms', now - 6 * 60_000),
      line('output', ' GET /settings 200 in 96ms', now - 3 * 60_000),
      line('output', ' GET /api/bugs 200 in 27ms', now - 48_000)
    ],
    p2: [
      line('system', 'npm run dev', now - 6_000),
      line('output', '[backend] notes-api listening on http://localhost:5000', now - 5_100),
      line('output', '[frontend] VITE v7.1.2  ready in 412 ms', now - 4_800),
      line('output', '[frontend] ➜  Local:   http://localhost:5173', now - 4_760),
      line('output', '[frontend] ➜  Network: use --host to expose', now - 4_750)
    ],
    p3: [
      line('system', 'npm run dev', now - 26 * 60_000),
      line('output', '> portfolio@0.1.0 dev', now - 26 * 60_000 + 100),
      line('output', '> vite --port 3001', now - 26 * 60_000 + 120),
      line('output', '  VITE v7.1.2  ready in 338 ms', now - 26 * 60_000 + 900),
      line('system', 'Stopped', now - 18 * 60_000)
    ],
    p4: [
      line('system', 'npm run dev', now - 2 * 60_000),
      line('output', '> docs-preview@0.1.0 dev', now - 2 * 60_000 + 120),
      line('output', '> next dev', now - 2 * 60_000 + 140),
      line('output', ''),
      line('output', '  ▲ Next.js 16.4.6', now - 2 * 60_000 + 900),
      line(
        'output',
        'Error: listen EADDRINUSE: address already in use :::3000',
        now - 2 * 60_000 + 1010
      ),
      line(
        'output',
        '    at Server.setupListenHandle [as _listen2] (node:net:1900:16)',
        now - 2 * 60_000 + 1012
      ),
      line(
        'output',
        '    at listenInCluster (node:net:1958:12)',
        now - 2 * 60_000 + 1014
      ),
      line('output', '    at process.processTicksAndRejections (node:internal/process/task_queues:95:5)', now - 2 * 60_000 + 1016),
      line('system', 'Server exited with code 1.', now - 2 * 60_000 + 1600)
    ]
  }

  let projects: Project[] = empty
    ? []
    : [
        {
          id: 'p1',
          name: 'Bug Board',
          path: projectPath('D:\\OpenCode Projects\\Bug Board'),
          packageManager: 'npm',
          script: 'dev',
          command: 'npm run dev',
          port: 3000,
          url: 'http://localhost:3000',
          autoOpen: true,
          createdAt: new Date(now - 86_400_000 * 18).toISOString(),
          updatedAt: new Date(now - 86_400_000 * 3).toISOString(),
          lastRunAt: new Date(now - 12 * 60_000).toISOString(),
          runCount: 42
        },
        {
          id: 'p2',
          name: 'Notes Buddy',
          path: projectPath('D:\\OpenCode Projects\\Notes Buddy'),
          packageManager: 'npm',
          script: 'dev',
          command: 'npm run dev',
          port: 5173,
          url: 'http://localhost:5173',
          autoOpen: false,
          createdAt: new Date(now - 86_400_000 * 12).toISOString(),
          updatedAt: new Date(now - 86_400_000 * 2).toISOString(),
          lastRunAt: new Date(now - 6_000).toISOString(),
          runCount: 18
        },
        {
          id: 'p3',
          name: 'Portfolio',
          path: projectPath('D:\\OpenCode Projects\\Portfolio'),
          packageManager: 'pnpm',
          script: 'dev',
          command: 'pnpm run dev',
          port: 3001,
          url: 'http://localhost:3001',
          autoOpen: true,
          createdAt: new Date(now - 86_400_000 * 30).toISOString(),
          updatedAt: new Date(now - 86_400_000 * 6).toISOString(),
          lastRunAt: new Date(now - 18 * 60_000).toISOString(),
          runCount: 7
        },
        {
          id: 'p4',
          name: 'Docs Preview',
          path: projectPath('D:\\OpenCode Projects\\Docs Preview'),
          packageManager: 'npm',
          script: 'dev',
          command: 'npm run dev',
          port: 3000,
          url: 'http://localhost:3000',
          autoOpen: true,
          createdAt: new Date(now - 86_400_000 * 4).toISOString(),
          updatedAt: new Date(now - 86_400_000 * 1).toISOString(),
          lastRunAt: new Date(now - 2 * 60_000).toISOString(),
          runCount: 3
        }
      ]

  const defaultRuntime = (projectId: string, status: RuntimeStatus = 'stopped'): Runtime => ({
    projectId,
    status,
    alive: status === 'running' || status === 'starting' || status === 'stopping',
    pid: status === 'running' || status === 'starting' ? 5280 : null,
    startedAt: status === 'running' ? now - 12 * 60_000 : status === 'starting' ? now - 6_000 : null,
    readyAt: status === 'running' ? now - 12 * 60_000 + 1_700 : null,
    error: null,
    adopted: false
  })

  if (failed) projects = projects.filter((project) => project.id === 'p4')

  const runtimes: Record<string, Runtime> = empty
    ? {}
    : {
        p1: defaultRuntime('p1', 'running'),
        p2: defaultRuntime('p2', 'starting'),
        p3: defaultRuntime('p3', 'stopped'),
        p4: {
          projectId: 'p4',
          status: 'error',
          alive: false,
          pid: null,
          startedAt: now - 2 * 60_000,
          readyAt: null,
          error: 'Server exited with code 1.',
          adopted: false
        }
      }

  if (failed) {
    for (const key of Object.keys(runtimes)) {
      if (key !== 'p4') delete runtimes[key]
    }
  }

  const projectsEvent = emitter<Project[]>()
  const runtimeEvent = emitter<Runtime>()
  const runtimeSnapshotEvent = emitter<Runtime[]>()
  const logsEvent = emitter<{ projectId: string; lines: LogLine[] }>()
  const settingsEvent = emitter<AppSettings>()
  const dbEvent = emitter<DbState>()
  const toastEvent = emitter<ToastPayload>()
  const collapsedEvent = emitter<boolean>()
  const navigateEvent = emitter<{ view: AppViewName; projectId?: string }>()

  // ?demo=store previews the Microsoft Store flavour: local file storage, Windows-managed startup.
  const store = demoState === 'store'
  const db: DbState = mac
    ? {
        kind: 'file',
        status: 'connected',
        uri: '/Users/you/Library/Application Support/Gantry/gantry-data.json',
        database: '',
        error: null
      }
    : store
    ? {
        kind: 'file',
        status: 'connected',
        uri: 'C:\\Users\\you\\AppData\\Roaming\\Gantry\\gantry-data.json',
        database: '',
        error: null
      }
    : {
        kind: 'mongo',
        status: 'connected',
        uri: 'mongodb://127.0.0.1:27017',
        database: 'starter',
        error: null
      }

  const pushRuntime = (runtime: Runtime): void => {
    runtimes[runtime.projectId] = runtime
    runtimeEvent.emit(runtime)
  }

  const appendLogs = (projectId: string, lines: LogLine[]): void => {
    logs[projectId] = [...(logs[projectId] ?? []), ...lines].slice(-1500)
    logsEvent.emit({ projectId, lines })
  }

  const stopTimer = (projectId: string): void => {
    const runtime = runtimes[projectId]
    if (!runtime) return
    pushRuntime({
      ...runtime,
      status: 'stopping',
      error: null
    })
    setTimeout(() => {
      appendLogs(projectId, [line('system', 'Stopped')])
      pushRuntime({
        projectId,
        status: 'stopped',
        alive: false,
        pid: null,
        startedAt: null,
        readyAt: null,
        error: null,
        adopted: false
      })
    }, 480)
  }

  const startProject = (project: Project, silent = false): StartResult => {
    const existing = runtimes[project.id]
    if (existing?.alive) {
      return { ok: false, code: 'ALREADY_RUNNING', error: `${project.name} is already running.` }
    }
    const startedAt = Date.now()
    appendLogs(project.id, [line('system', project.command)])
    pushRuntime({
      projectId: project.id,
      status: 'starting',
      alive: true,
      pid: 5280,
      startedAt,
      readyAt: null,
      error: null,
      adopted: false
    })
    setTimeout(() => {
      const current = runtimes[project.id]
      if (!current || current.status !== 'starting') return
      appendLogs(project.id, [
        line('output', `  VITE v7.1.2  ready in 412 ms`),
        line('output', `  ➜  Local:   ${project.url}`),
        line('system', `Ready on ${project.url} (1.2s)`)
      ])
      pushRuntime({
        ...current,
        status: 'running',
        readyAt: Date.now()
      })
    }, 2200)
    if (!silent) {
      // The panel's own runtime transition supplies the in-app toast.
    }
    return { ok: true, projectId: project.id, projectName: project.name }
  }

  setTimeout(() => {
    const runtime = runtimes.p2
    if (!runtime || runtime.status !== 'starting') return
    appendLogs('p2', [line('system', 'Ready on http://localhost:5173 (6.1s)')])
    pushRuntime({ ...runtime, status: 'running', readyAt: Date.now() })
  }, 6500)

  const api: StarterApi = {
    bootstrap: async (): Promise<Bootstrap> => ({
      projects: [...projects],
      runtimes: Object.values(runtimes),
      settings: { ...settings },
      db,
      app: {
        name: 'Gantry',
        version: '1.0.0',
        platform: mac ? 'darwin' : 'win32',
        isPackaged: store || mac,
        isStore: store
      },
      collapsed: false,
      hotkeyRegistered: true,
      hotkeyError: null
    }),
    projects: {
      list: async () => [...projects],
      create: async (input: ProjectInput) => {
        const project: Project = {
          ...input,
          id: `demo-${Date.now()}`,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
          lastRunAt: null,
          runCount: 0
        }
        projects = [...projects, project]
        projectsEvent.emit([...projects])
        return project
      },
      update: async (id: string, input: ProjectInput) => {
        const project = projects.find((candidate) => candidate.id === id)
        if (!project) throw new Error('That project no longer exists.')
        const updated: Project = {
          ...project,
          ...input,
          updatedAt: new Date().toISOString()
        }
        projects = projects.map((candidate) => (candidate.id === id ? updated : candidate))
        projectsEvent.emit([...projects])
        return updated
      },
      remove: async (id: string) => {
        projects = projects.filter((project) => project.id !== id)
        projectsEvent.emit([...projects])
        delete runtimes[id]
        delete logs[id]
      },
      start: async (id: string) => {
        const project = projects.find((candidate) => candidate.id === id)
        if (!project) return { ok: false, code: 'NOT_FOUND', error: 'Project not found.' }
        if (project.port === 3000 && runtimes.p1?.status === 'running' && project.id !== 'p1') {
          return {
            ok: false,
            code: 'PORT_IN_USE',
            error: 'Port 3000 is already in use.',
            url: project.url,
            projectId: project.id,
            projectName: project.name
          }
        }
        return startProject(project)
      },
      stop: async (id: string): Promise<IpcResult> => {
        stopTimer(id)
        return { ok: true }
      },
      startAll: async () => {
        const results: StartResult[] = []
        for (const project of projects) {
          if (runtimes[project.id]?.alive) continue
          results.push(startProject(project, true))
        }
        return results
      },
      stopAll: async () => {
        for (const project of projects) {
          if (runtimes[project.id]?.alive) stopTimer(project.id)
        }
        return []
      },
      open: async () => undefined,
      reveal: async () => undefined,
      detect: async (folder: string) => makeDetection(folder),
      pickFolder: async () => makeDetection('D:\\OpenCode Projects\\Atlas'),
      logs: async (id: string) => [...(logs[id] ?? [])],
      clearLogs: async (id: string) => {
        logs[id] = []
        logsEvent.emit({ projectId: id, lines: [] })
      }
    },
    settings: {
      update: async (patch) => {
        Object.assign(settings, patch)
        settingsEvent.emit({ ...settings })
        return { ...settings }
      },
      setHotkey: async (hotkey, enabled) => {
        settings.hotkey = hotkey
        settings.hotkeyEnabled = enabled
        settingsEvent.emit({ ...settings })
        return { ok: true, settings: { ...settings }, hotkeyRegistered: enabled }
      },
      suspendHotkey: async () => undefined,
      resumeHotkey: async () => undefined
    },
    window: {
      setCollapsed: async (collapsed) => {
        collapsedEvent.emit(collapsed)
      },
      hide: async () => undefined,
      show: async () => undefined
    },
    db: {
      retry: async () => db
    },
    app: {
      openStartupSettings: async () => undefined
    },
    clipboard: {
      write: async (text: string) => {
        try {
          await navigator.clipboard.writeText(text)
        } catch {
          // Clipboard access can be denied in a plain browser preview.
        }
      }
    },
    events: {
      onProjects: projectsEvent.subscribe,
      onRuntime: runtimeEvent.subscribe,
      onRuntimeSnapshot: runtimeSnapshotEvent.subscribe,
      onLogs: logsEvent.subscribe,
      onSettings: settingsEvent.subscribe,
      onDb: dbEvent.subscribe,
      onToast: toastEvent.subscribe,
      onCollapsed: collapsedEvent.subscribe,
      onNavigate: (callback) => navigateEvent.subscribe(({ view, projectId }) => callback(view, projectId))
    }
  }

  return api
}
