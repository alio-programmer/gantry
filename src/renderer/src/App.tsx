import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  ChevronUp,
  Play,
  Plus,
  RefreshCw,
  Settings,
  Square
} from 'lucide-react'
import type {
  AppInfo,
  AppSettings,
  DbState,
  LogLine,
  Project,
  Runtime,
  RuntimeStatus
} from '@shared/types'
import { api, initialProjectId, initialView, isDemo } from './lib/api'
import { cleanErrorMessage, storageLabel } from './lib/format'
import { AddEditView } from './views/AddEditView'
import { SettingsView } from './views/SettingsView'
import { LogsView } from './views/LogsView'
import { Pill } from './components/Pill'
import { ServiceLine } from './components/ServiceLine'
import { BoardCount } from './components/BoardCount'
import { Mark } from './components/Mark'
import { ProjectRow } from './components/ProjectRow'
import { RowMenu, rowMenuPosition, type RowMenuState } from './components/RowMenu'
import { ConfirmRemove } from './components/ConfirmRemove'
import { Toasts, type ToastAction, type ToastItem } from './components/Toasts'
import {
  cn,
  GhostButton,
  IconButton,
  PrimaryButton,
  Spinner
} from './components/ui'

type View =
  | { name: 'list' }
  | { name: 'add' }
  | { name: 'edit'; projectId: string }
  | { name: 'settings' }
  | { name: 'logs'; projectId: string }

type ToastInput = Omit<ToastItem, 'id'>
type SettingsPatch = Partial<Omit<AppSettings, 'windowBounds' | 'hotkey' | 'hotkeyEnabled'>>

function initialViewState(): View {
  if (initialView === 'settings') return { name: 'settings' }
  if (initialView === 'add') return { name: 'add' }
  if (initialView === 'edit' && initialProjectId) {
    return { name: 'edit', projectId: initialProjectId }
  }
  return { name: 'list' }
}

export default function App() {
  const [booted, setBooted] = useState(false)
  const [bootError, setBootError] = useState<string | null>(null)
  const [projects, setProjects] = useState<Project[]>([])
  const [runtimes, setRuntimes] = useState<Record<string, Runtime>>({})
  const [settings, setSettings] = useState<AppSettings | null>(null)
  const [db, setDb] = useState<DbState | null>(null)
  const [appInfo, setAppInfo] = useState<AppInfo | null>(null)
  const [collapsed, setCollapsed] = useState(() => window.innerHeight < 200)
  const [view, setView] = useState<View>(initialViewState)
  const [toasts, setToasts] = useState<ToastItem[]>([])
  const [logs, setLogs] = useState<Record<string, LogLine[]>>({})
  const [logsLoading, setLogsLoading] = useState<Record<string, boolean>>({})
  const [busy, setBusy] = useState<Record<string, boolean>>({})
  const [bulkAction, setBulkAction] = useState<'start' | 'stop' | null>(null)
  const [hotkeyRegistered, setHotkeyRegistered] = useState(true)
  const [hotkeyError, setHotkeyError] = useState<string | null>(null)
  const [rowMenu, setRowMenu] = useState<RowMenuState | null>(null)
  const [confirmRemove, setConfirmRemove] = useState<Project | null>(null)
  const [removing, setRemoving] = useState(false)
  const [now, setNow] = useState(Date.now())

  const toastIdRef = useRef(0)
  const lastStatusRef = useRef<Record<string, RuntimeStatus>>({})
  const previousDbStatusRef = useRef<string | null>(null)
  const appliedInitialViewRef = useRef(false)
  const compact = useRef(window.innerHeight < 200).current

  const pushToast = useCallback((input: ToastInput) => {
    setToasts((previous) => {
      toastIdRef.current += 1
      return [...previous, { ...input, id: toastIdRef.current }].slice(-2)
    })
  }, [])

  const dismissToast = useCallback((id: number) => {
    setToasts((previous) => previous.filter((toast) => toast.id !== id))
  }, [])

  const openUrl = useCallback(
    async (url: string) => {
      if (!url) return
      try {
        await api.projects.open(url)
      } catch (error) {
        pushToast({
          kind: 'error',
          message: 'Could not open the project URL',
          detail: cleanErrorMessage(error)
        })
      }
    },
    [pushToast]
  )

  const loadLogs = useCallback(
    async (projectId: string) => {
      setLogsLoading((previous) => ({ ...previous, [projectId]: true }))
      try {
        const lines = await api.projects.logs(projectId)
        setLogs((previous) => {
          const current = previous[projectId] ?? []
          if (current.length === 0) return { ...previous, [projectId]: lines }
          const bySeq = new Map<number, LogLine>()
          for (const line of [...current, ...lines]) bySeq.set(line.seq, line)
          return {
            ...previous,
            [projectId]: [...bySeq.values()].sort((left, right) => left.seq - right.seq).slice(-1500)
          }
        })
      } catch (error) {
        pushToast({
          kind: 'error',
          message: 'Could not read the logs',
          detail: cleanErrorMessage(error)
        })
      } finally {
        setLogsLoading((previous) => ({ ...previous, [projectId]: false }))
      }
    },
    [pushToast]
  )

  useEffect(() => {
    let active = true

    const unsubscribe = [
      api.events.onProjects((next) => {
        if (active) setProjects(next)
      }),
      api.events.onRuntime((runtime) => {
        if (!active) return
        setRuntimes((previous) => ({ ...previous, [runtime.projectId]: runtime }))
      }),
      api.events.onRuntimeSnapshot((snapshot) => {
        if (!active) return
        setRuntimes(
          Object.fromEntries(snapshot.map((runtime) => [runtime.projectId, runtime]))
        )
      }),
      api.events.onLogs(({ projectId, lines }) => {
        if (!active || lines.length === 0) return
        setLogs((previous) => {
          const current = previous[projectId] ?? []
          const seen = new Set(current.map((line) => line.seq))
          const fresh = lines.filter((line) => !seen.has(line.seq))
          if (fresh.length === 0) return previous
          return { ...previous, [projectId]: [...current, ...fresh].slice(-1500) }
        })
      }),
      api.events.onSettings((next) => {
        if (active) setSettings(next)
      }),
      api.events.onDb((next) => {
        if (active) setDb(next)
      }),
      api.events.onToast((toast) => {
        if (active) pushToast(toast)
      }),
      api.events.onCollapsed((next) => {
        if (active) setCollapsed(next)
      }),
      api.events.onNavigate((nextView, projectId) => {
        if (!active) return
        if (nextView === 'settings') setView({ name: 'settings' })
        else setView({ name: 'logs', projectId: projectId ?? '' })
      })
    ]

    api
      .bootstrap()
      .then((data) => {
        if (!active) return
        setProjects(data.projects)
        setRuntimes(
          Object.fromEntries(data.runtimes.map((runtime) => [runtime.projectId, runtime]))
        )
        setSettings(data.settings)
        setDb(data.db)
        setAppInfo(data.app)
        setCollapsed(data.collapsed)
        setHotkeyRegistered(data.hotkeyRegistered)
        setHotkeyError(data.hotkeyError)
        lastStatusRef.current = Object.fromEntries(
          data.runtimes.map((runtime) => [runtime.projectId, runtime.status])
        )
        previousDbStatusRef.current = data.db.status
        setNow(Date.now())
        setBooted(true)
      })
      .catch((error) => {
        if (!active) return
        setBootError(cleanErrorMessage(error))
      })

    return () => {
      active = false
      for (const off of unsubscribe) off()
    }
  }, [pushToast])

  const runningCount = useMemo(
    () => Object.values(runtimes).filter((runtime) => runtime.status === 'running').length,
    [runtimes]
  )
  const startingCount = useMemo(
    () => Object.values(runtimes).filter((runtime) => runtime.status === 'starting').length,
    [runtimes]
  )
  const errorCount = useMemo(
    () => Object.values(runtimes).filter((runtime) => runtime.status === 'error').length,
    [runtimes]
  )
  const anyAlive = useMemo(
    () => Object.values(runtimes).some((runtime) => runtime.alive),
    [runtimes]
  )
  const hasStopped = useMemo(
    () => projects.some((project) => !runtimes[project.id]?.alive),
    [projects, runtimes]
  )

  const activeEditProject =
    view.name === 'edit' ? projects.find((project) => project.id === view.projectId) : undefined
  const activeLogProject =
    view.name === 'logs' ? projects.find((project) => project.id === view.projectId) : undefined

  const effectiveView: View =
    (view.name === 'edit' && !activeEditProject) || (view.name === 'logs' && !activeLogProject)
      ? { name: 'list' }
      : view

  useEffect(() => {
    if (!booted || appliedInitialViewRef.current) return
    appliedInitialViewRef.current = true
    if (initialView === 'logs') {
      const target = projects.find((project) => project.id === initialProjectId) ?? projects[0]
      if (target) setView({ name: 'logs', projectId: target.id })
      else setView({ name: 'list' })
    } else if (initialView === 'edit' && initialProjectId) {
      setView({ name: 'edit', projectId: initialProjectId })
    }
  }, [booted, projects])

  useEffect(() => {
    if (view.name === 'logs' && !view.projectId && projects.length > 0) {
      setView({ name: 'logs', projectId: projects[0].id })
    }
  }, [projects, view])

  const logsProjectId = effectiveView.name === 'logs' ? effectiveView.projectId : null

  useEffect(() => {
    if (!booted || !logsProjectId) return
    void loadLogs(logsProjectId)
  }, [booted, loadLogs, logsProjectId])

  useEffect(() => {
    if (!booted || Object.keys(runtimes).length === 0) return
    let changed = false
    for (const runtime of Object.values(runtimes)) {
      const previousStatus = lastStatusRef.current[runtime.projectId]
      if (previousStatus === runtime.status) continue
      lastStatusRef.current[runtime.projectId] = runtime.status
      changed = true
      if (!previousStatus) continue
      const project = projects.find((candidate) => candidate.id === runtime.projectId)
      if (!project) continue
      if (runtime.status === 'running') {
        setNow(Date.now())
        pushToast({
          kind: 'success',
          message: `${project.name} is live`,
          detail: project.url || undefined,
          action: project.url
            ? { label: 'Open', onClick: () => void openUrl(project.url) }
            : undefined
        })
      } else if (runtime.status === 'error') {
        pushToast({
          kind: 'error',
          message: runtime.alive ? `${project.name} needs attention` : `${project.name} stopped`,
          detail: runtime.error ?? undefined,
          action: {
            label: 'Logs',
            onClick: () => setView({ name: 'logs', projectId: project.id })
          }
        })
      }
    }
    if (changed) setNow(Date.now())
  }, [booted, openUrl, projects, pushToast, runtimes])

  useEffect(() => {
    if (!db || !booted) return
    const previous = previousDbStatusRef.current
    previousDbStatusRef.current = db.status
    if (previous === db.status) return
    if (db.status === 'error') {
      pushToast({
        kind: 'error',
        message: `${storageLabel(db)} is offline`,
        detail: db.error ?? undefined
      })
    } else if (db.status === 'connected' && previous === 'error') {
      pushToast({ kind: 'success', message: `${storageLabel(db)} reconnected` })
    }
  }, [booted, db, pushToast])

  const anyStarting = startingCount > 0
  useEffect(() => {
    const interval = anyStarting ? 1000 : 20_000
    const timer = window.setInterval(() => setNow(Date.now()), interval)
    return () => window.clearInterval(timer)
  }, [anyStarting])

  useEffect(() => {
    const onResize = (): void => setCollapsed(window.innerHeight < 200)
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [])

  const setPanelCollapsed = useCallback(
    async (next: boolean) => {
      setRowMenu(null)
      setConfirmRemove(null)
      try {
        await api.window.setCollapsed(next)
      } catch (error) {
        pushToast({
          kind: 'error',
          message: next ? 'Could not collapse the panel' : 'Could not open the panel',
          detail: cleanErrorMessage(error)
        })
      }
    },
    [pushToast]
  )

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.key !== 'Escape') return
      if (confirmRemove) {
        setConfirmRemove(null)
        return
      }
      if (rowMenu) {
        setRowMenu(null)
        return
      }
      if (view.name !== 'list') {
        setView({ name: 'list' })
        return
      }
      if (booted && !collapsed) void setPanelCollapsed(true)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [booted, collapsed, confirmRemove, rowMenu, setPanelCollapsed, view.name])

  const startProject = useCallback(
    async (project: Project) => {
      setBusy((previous) => ({ ...previous, [project.id]: true }))
      try {
        const result = await api.projects.start(project.id)
        // SPAWN_FAILED and TOOL_MISSING are explained on the project row itself, so they get no toast.
        if (!result.ok && result.code !== 'SPAWN_FAILED' && result.code !== 'TOOL_MISSING') {
          const openTarget = result.url ?? project.url
          const action: ToastAction | undefined =
            openTarget && (result.code === 'PORT_IN_USE' || result.code === 'ALREADY_RUNNING')
              ? { label: 'Open', onClick: () => void openUrl(openTarget) }
              : undefined
          pushToast({
            kind: 'error',
            message: result.error ?? `Could not start ${project.name}`,
            detail:
              result.code === 'PORT_IN_USE'
                ? 'Something else is already listening on that port.'
                : undefined,
            action
          })
        }
      } catch (error) {
        pushToast({
          kind: 'error',
          message: `Could not start ${project.name}`,
          detail: cleanErrorMessage(error)
        })
      } finally {
        setBusy((previous) => ({ ...previous, [project.id]: false }))
      }
    },
    [openUrl, pushToast]
  )

  const stopProject = useCallback(
    async (project: Project) => {
      setBusy((previous) => ({ ...previous, [project.id]: true }))
      try {
        await api.projects.stop(project.id)
      } catch (error) {
        pushToast({
          kind: 'error',
          message: `Could not stop ${project.name}`,
          detail: cleanErrorMessage(error)
        })
      } finally {
        setBusy((previous) => ({ ...previous, [project.id]: false }))
      }
    },
    [pushToast]
  )

  const summarizeFailures = useCallback(
    (results: Array<{ ok: boolean; error?: string; code?: string; url?: string; projectName?: string }>) => {
      const failures = results.filter((result) => !result.ok)
      if (failures.length === 0) return
      if (failures.length === 1) {
        const failure = failures[0]
        pushToast({
          kind: 'error',
          message: failure.error ?? `${failure.projectName ?? 'The project'} could not start`,
          action:
            failure.url
              ? { label: 'Open', onClick: () => void openUrl(failure.url as string) }
              : undefined
        })
      } else {
        pushToast({
          kind: 'error',
          message: `${failures.length} projects could not start`,
          detail: failures
            .map((failure) => `${failure.projectName ?? 'Project'}: ${failure.error ?? 'unknown error'}`)
            .join('  ·  ')
        })
      }
    },
    [openUrl, pushToast]
  )

  const startAll = async (): Promise<void> => {
    setBulkAction('start')
    try {
      const results = await api.projects.startAll()
      summarizeFailures(results)
    } catch (error) {
      pushToast({
        kind: 'error',
        message: 'Could not start the projects',
        detail: cleanErrorMessage(error)
      })
    } finally {
      setBulkAction(null)
    }
  }

  const stopAll = async (): Promise<void> => {
    setBulkAction('stop')
    try {
      const results = await api.projects.stopAll()
      const failures = results.filter((result) => !result.ok)
      if (failures.length > 0) {
        pushToast({
          kind: 'error',
          message: `${failures.length} ${failures.length === 1 ? 'project' : 'projects'} could not stop`,
          detail: failures.map((failure) => failure.error ?? 'unknown error').join('  ·  ')
        })
      }
    } catch (error) {
      pushToast({
        kind: 'error',
        message: 'Could not stop the projects',
        detail: cleanErrorMessage(error)
      })
    } finally {
      setBulkAction(null)
    }
  }

  const openAdd = (): void => {
    if (db?.status !== 'connected') return
    setView({ name: 'add' })
  }

  const openEdit = (project: Project): void => {
    setRowMenu(null)
    setView({ name: 'edit', projectId: project.id })
  }

  const openLogs = (project: Project): void => {
    setRowMenu(null)
    setView({ name: 'logs', projectId: project.id })
  }

  const revealProject = async (project: Project): Promise<void> => {
    setRowMenu(null)
    try {
      await api.projects.reveal(project.id)
    } catch (error) {
      pushToast({
        kind: 'error',
        message: 'Could not reveal the project folder',
        detail: cleanErrorMessage(error)
      })
    }
  }

  const requestRemove = (project: Project): void => {
    setRowMenu(null)
    setConfirmRemove(project)
  }

  const removeConfirmed = async (): Promise<void> => {
    if (!confirmRemove) return
    const project = confirmRemove
    setRemoving(true)
    try {
      await api.projects.remove(project.id)
      setConfirmRemove(null)
      if (
        (view.name === 'edit' || view.name === 'logs') &&
        view.projectId === project.id
      ) {
        setView({ name: 'list' })
      }
      pushToast({ kind: 'info', message: `${project.name} removed`, detail: 'Its folder was left untouched.' })
    } catch (error) {
      pushToast({
        kind: 'error',
        message: `Could not remove ${project.name}`,
        detail: cleanErrorMessage(error)
      })
    } finally {
      setRemoving(false)
    }
  }

  const updateSettings = useCallback(
    async (patch: SettingsPatch): Promise<boolean> => {
      if (!settings) return false
      const previous = settings
      setSettings({ ...settings, ...patch })
      try {
        const next = await api.settings.update(patch)
        setSettings(next)
        return true
      } catch (error) {
        setSettings(previous)
        pushToast({
          kind: 'error',
          message: 'Could not save the setting',
          detail: cleanErrorMessage(error)
        })
        return false
      }
    },
    [pushToast, settings]
  )

  const setHotkey = useCallback(
    async (hotkey: string, enabled: boolean): Promise<{ ok: boolean; error?: string }> => {
      try {
        const result = await api.settings.setHotkey(hotkey, enabled)
        setSettings(result.settings)
        setHotkeyRegistered(result.hotkeyRegistered)
        setHotkeyError(result.ok ? null : (result.error ?? 'That shortcut could not be used.'))
        return { ok: result.ok, error: result.error }
      } catch (error) {
        const message = cleanErrorMessage(error)
        setHotkeyError(message)
        return { ok: false, error: message }
      }
    },
    []
  )

  const retryDb = useCallback(async (): Promise<void> => {
    setDb((previous) =>
      previous ? { ...previous, status: 'connecting', error: null } : previous
    )
    try {
      const state = await api.db.retry()
      setDb(state)
    } catch (error) {
      pushToast({
        kind: 'error',
        message: 'Could not reconnect to storage',
        detail: cleanErrorMessage(error)
      })
    }
  }, [pushToast])

  const openStartupSettings = useCallback(async (): Promise<void> => {
    try {
      await api.app.openStartupSettings()
    } catch (error) {
      pushToast({
        kind: 'error',
        message: 'Could not open Windows settings',
        detail: cleanErrorMessage(error)
      })
    }
  }, [pushToast])

  const suspendHotkey = useCallback(async (): Promise<void> => {
    try {
      await api.settings.suspendHotkey()
      setHotkeyRegistered(false)
    } catch {
      // Recording still works; the shortcut just remains active for this press.
    }
  }, [])

  const resumeHotkey = useCallback(async (): Promise<void> => {
    try {
      await api.settings.resumeHotkey()
      setHotkeyRegistered(true)
    } catch (error) {
      pushToast({
        kind: 'error',
        message: 'Could not restore the global shortcut',
        detail: cleanErrorMessage(error)
      })
    }
  }, [pushToast])

  const copyLogs = async (project: Project): Promise<void> => {
    const lines = logs[project.id] ?? []
    if (lines.length === 0) return
    try {
      await api.clipboard.write(lines.map((line) => line.text).join('\n'))
      pushToast({ kind: 'success', message: 'Logs copied' })
    } catch (error) {
      pushToast({
        kind: 'error',
        message: 'Could not copy the logs',
        detail: cleanErrorMessage(error)
      })
    }
  }

  const clearLogs = async (project: Project): Promise<void> => {
    try {
      await api.projects.clearLogs(project.id)
      setLogs((previous) => ({ ...previous, [project.id]: [] }))
      pushToast({ kind: 'info', message: 'Logs cleared' })
    } catch (error) {
      pushToast({
        kind: 'error',
        message: 'Could not clear the logs',
        detail: cleanErrorMessage(error)
      })
    }
  }

  const dbConnected = db?.status === 'connected'
  const storage = storageLabel(db)

  const toastBottom =
    effectiveView.name === 'list' ? 58 : effectiveView.name === 'settings' ? 12 : effectiveView.name === 'logs' ? 48 : 58

  const rootClass = cn('h-full w-full p-[6px]', isDemo && 'demo-stage')

  if (!booted) {
    return (
      <div className={rootClass}>
        <div className={cn('panel-shell relative overflow-hidden', compact ? 'h-[52px]' : 'h-full')}>
          {compact ? (
            <div className="flex h-full items-center gap-2.5 px-3">
              <Mark size={19} />
              <span className="t-wordmark text-[13px] text-fg">Gantry</span>
              <div className="ml-auto flex items-center gap-2 text-[11px] text-fg-3">
                {bootError ? (
                  <>
                    <span className="text-fault">Could not connect</span>
                    <button
                      type="button"
                      aria-label="Reload Gantry"
                      onClick={() => window.location.reload()}
                      className="inline-flex h-[24px] w-[24px] items-center justify-center rounded-ctl text-fg-2 hover:bg-wash hover:text-fg"
                    >
                      <RefreshCw size={12} strokeWidth={1.8} />
                    </button>
                  </>
                ) : (
                  <>
                    <Spinner size={12} />
                    Connecting
                  </>
                )}
              </div>
            </div>
          ) : (
            <div className="flex h-full flex-col">
              <div className="absolute inset-x-3 top-[3px]">
                <div className="h-[3px] w-full bg-accent lamp-pulse" />
              </div>
              <div className="flex h-[52px] shrink-0 items-center gap-2.5 px-gutter">
                <Mark size={21} />
                <span className="t-wordmark text-fg">Gantry</span>
              </div>
              <div className="h-px bg-rule" />
              <div className="flex flex-1 flex-col items-start justify-center gap-3 px-7 pb-10">
                {bootError ? (
                  <>
                    <div className="t-title text-fg">Can&apos;t reach your projects</div>
                    <div className="max-w-[264px] text-[12px] leading-[1.55] text-fault">
                      {bootError}
                    </div>
                    <PrimaryButton onClick={() => window.location.reload()}>Reload</PrimaryButton>
                  </>
                ) : (
                  <div className="flex items-center gap-2 text-[12px] text-fg-2">
                    <Spinner size={13} />
                    Connecting to your projects…
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    )
  }

  return (
    <div className={rootClass}>
      {collapsed ? (
        <div className="relative h-[52px]">
          <Pill
            projects={projects}
            runtimes={runtimes}
            liveCount={runningCount}
            onExpand={() => void setPanelCollapsed(false)}
          />
        </div>
      ) : (
        <div className="panel-shell relative flex h-full min-h-0 select-none flex-col overflow-hidden">
          <div className="absolute inset-x-3 top-[3px] z-20">
            <ServiceLine projects={projects} runtimes={runtimes} />
          </div>

          {effectiveView.name === 'list' ? (
            <>
              <header className="app-drag flex h-[52px] shrink-0 items-center gap-2.5 pl-gutter pr-2">
                <Mark size={21} />
                <span className="t-wordmark text-fg">Gantry</span>
                <div className="ml-auto flex items-center gap-2">
                  <BoardCount
                    total={projects.length}
                    running={runningCount}
                    starting={startingCount}
                    errors={errorCount}
                  />
                  <div className="flex items-center">
                    <IconButton
                      label="Open settings"
                      onClick={() => setView({ name: 'settings' })}
                      className="app-no-drag"
                    >
                      <Settings size={15} strokeWidth={1.7} />
                    </IconButton>
                    <IconButton
                      label="Collapse the panel"
                      onClick={() => void setPanelCollapsed(true)}
                      className="app-no-drag"
                    >
                      <ChevronUp size={16} strokeWidth={1.8} />
                    </IconButton>
                  </div>
                </div>
              </header>
              <div className="h-px shrink-0 bg-rule" />

              {projects.length > 0 ? (
                <div className="t-micro flex h-[26px] shrink-0 items-center gap-3 border-b border-rule px-gutter text-fg-3">
                  <span className="w-rail shrink-0">Port</span>
                  <span>Project</span>
                </div>
              ) : null}

              <main className="min-h-0 flex-1 overflow-y-auto">
                {projects.length === 0 ? (
                  <div className="flex h-full flex-col items-start justify-center px-7 pb-10">
                    <Mark size={48} />
                    <div className="t-title mt-5 text-fg">Nothing on the board</div>
                    <p className="mt-2 max-w-[264px] text-[12px] leading-[1.55] text-fg-2">
                      Add a Node project and Gantry reads its command, port and URL from
                      package.json.
                    </p>
                    <PrimaryButton className="mt-5" onClick={openAdd} disabled={!dbConnected}>
                      <Plus size={13} strokeWidth={2.2} />
                      Add a project
                    </PrimaryButton>
                    {!dbConnected ? (
                      <div className="mt-2.5 text-[11px] text-fault">
                        {db?.kind === 'file'
                          ? 'Local storage is unavailable.'
                          : 'Reconnect to MongoDB to add one.'}
                      </div>
                    ) : null}
                  </div>
                ) : (
                  projects.map((project) => (
                    <ProjectRow
                      key={project.id}
                      project={project}
                      runtime={runtimes[project.id]}
                      now={now}
                      busy={Boolean(busy[project.id])}
                      disabled={bulkAction !== null}
                      menuOpen={rowMenu?.project.id === project.id}
                      onStart={(target) => void startProject(target)}
                      onStop={(target) => void stopProject(target)}
                      onOpen={(target) => void openUrl(target.url)}
                      onLogs={openLogs}
                      onMore={(target, anchor) =>
                        setRowMenu({ project: target, ...rowMenuPosition(anchor) })
                      }
                    />
                  ))
                )}
              </main>

              {db?.status === 'error' ? (
                <div className="flex shrink-0 items-center gap-2.5 border-t border-fault/30 bg-fault/[0.07] px-gutter py-2">
                  <span className="h-[7px] w-[7px] shrink-0 rounded-full bg-fault" />
                  <div className="min-w-0 flex-1 text-[11px] leading-[1.4] text-fault">
                    {storage} is offline. Changes won&apos;t be saved until it reconnects.
                  </div>
                  <button
                    type="button"
                    onClick={() => void retryDb()}
                    className="inline-flex h-[24px] shrink-0 items-center gap-1 rounded-ctl border border-fault/40 px-2 text-[11px] font-semibold text-fault transition-colors hover:bg-fault/10 disabled:opacity-50"
                  >
                    <RefreshCw size={11} strokeWidth={1.9} />
                    Retry
                  </button>
                </div>
              ) : null}

              <footer className="flex h-[52px] shrink-0 items-center gap-1 border-t border-rule px-2">
                <GhostButton
                  type="button"
                  onClick={openAdd}
                  disabled={!dbConnected}
                  className="h-[32px] gap-1.5 px-2.5 text-fg"
                >
                  <Plus size={14} strokeWidth={1.9} />
                  Add project
                </GhostButton>
                {projects.length > 0 ? (
                  <div className="ml-auto flex items-center gap-0.5">
                    {hasStopped ? (
                      <GhostButton
                        type="button"
                        onClick={() => void startAll()}
                        disabled={bulkAction !== null}
                        className="h-[32px] gap-1.5 px-2.5 hover:text-accent"
                      >
                        {bulkAction === 'start' ? (
                          <Spinner size={12} />
                        ) : (
                          <Play size={11} strokeWidth={2.2} fill="currentColor" />
                        )}
                        Start all
                      </GhostButton>
                    ) : null}
                    {anyAlive ? (
                      <GhostButton
                        type="button"
                        onClick={() => void stopAll()}
                        disabled={bulkAction !== null}
                        className="h-[32px] gap-1.5 px-2.5 hover:text-fault"
                      >
                        {bulkAction === 'stop' ? (
                          <Spinner size={12} />
                        ) : (
                          <Square size={11} strokeWidth={2.2} fill="currentColor" />
                        )}
                        Stop all
                      </GhostButton>
                    ) : null}
                  </div>
                ) : null}
              </footer>
            </>
          ) : effectiveView.name === 'add' ? (
            <AddEditView
              mode="add"
              api={api}
              platform={appInfo?.platform}
              dbConnected={Boolean(dbConnected)}
              onBack={() => setView({ name: 'list' })}
              onSaved={() => setView({ name: 'list' })}
              onRemoved={() => setView({ name: 'list' })}
              addToast={pushToast}
            />
          ) : effectiveView.name === 'edit' && activeEditProject ? (
            <AddEditView
              key={activeEditProject.id}
              mode="edit"
              project={activeEditProject}
              api={api}
              platform={appInfo?.platform}
              dbConnected={Boolean(dbConnected)}
              onBack={() => setView({ name: 'list' })}
              onSaved={() => setView({ name: 'list' })}
              onRemoved={() => setView({ name: 'list' })}
              addToast={pushToast}
            />
          ) : effectiveView.name === 'settings' && settings && appInfo ? (
            <SettingsView
              settings={settings}
              appInfo={appInfo}
              db={db ?? { kind: 'mongo', status: 'connecting', uri: '', database: '', error: null }}
              hotkeyRegistered={hotkeyRegistered}
              hotkeyError={hotkeyError}
              onBack={() => setView({ name: 'list' })}
              onUpdate={updateSettings}
              onSetHotkey={setHotkey}
              onSuspendHotkey={suspendHotkey}
              onResumeHotkey={resumeHotkey}
              onRetryDb={retryDb}
              onOpenStartupSettings={openStartupSettings}
              addToast={pushToast}
            />
          ) : effectiveView.name === 'logs' && activeLogProject ? (
            <LogsView
              key={activeLogProject.id}
              project={activeLogProject}
              runtime={runtimes[activeLogProject.id]}
              logs={logs[activeLogProject.id] ?? null}
              loading={Boolean(logsLoading[activeLogProject.id]) && logs[activeLogProject.id] == null}
              now={now}
              busy={Boolean(busy[activeLogProject.id])}
              onBack={() => setView({ name: 'list' })}
              onOpen={() => void openUrl(activeLogProject.url)}
              onStart={() => void startProject(activeLogProject)}
              onStop={() => void stopProject(activeLogProject)}
              onCopy={() => void copyLogs(activeLogProject)}
              onClear={() => void clearLogs(activeLogProject)}
            />
          ) : null}

          <Toasts toasts={toasts} bottom={toastBottom} onDismiss={dismissToast} />
        </div>
      )}

      {rowMenu ? (
        <RowMenu
          state={rowMenu}
          runtime={runtimes[rowMenu.project.id]}
          onClose={() => setRowMenu(null)}
          onOpen={() => {
            setRowMenu(null)
            void openUrl(rowMenu.project.url)
          }}
          onLogs={() => openLogs(rowMenu.project)}
          onEdit={() => openEdit(rowMenu.project)}
          onReveal={() => void revealProject(rowMenu.project)}
          onRemove={() => requestRemove(rowMenu.project)}
        />
      ) : null}

      {confirmRemove ? (
        <ConfirmRemove
          project={confirmRemove}
          removing={removing}
          onCancel={() => setConfirmRemove(null)}
          onConfirm={() => void removeConfirmed()}
        />
      ) : null}
    </div>
  )
}
