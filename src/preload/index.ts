import { contextBridge, ipcRenderer } from 'electron'
import type { IpcRendererEvent } from 'electron'
import { EVENTS, IPC } from '@shared/ipc'
import type {
  AppSettings,
  AppViewName,
  Bootstrap,
  DbState,
  DetectionResult,
  HotkeyResult,
  IpcResult,
  LogLine,
  Project,
  ProjectInput,
  Runtime,
  StartResult,
  StarterApi,
  ToastPayload
} from '@shared/types'

function subscribe<T>(channel: string, callback: (payload: T) => void): () => void {
  const listener = (_event: IpcRendererEvent, payload: T): void => callback(payload)
  ipcRenderer.on(channel, listener)
  return () => ipcRenderer.removeListener(channel, listener)
}

const api: StarterApi = {
  bootstrap: () => ipcRenderer.invoke(IPC.bootstrap) as Promise<Bootstrap>,
  projects: {
    list: () => ipcRenderer.invoke(IPC.projectsList) as Promise<Project[]>,
    create: (input: ProjectInput) =>
      ipcRenderer.invoke(IPC.projectsCreate, input) as Promise<Project>,
    update: (id: string, input: ProjectInput) =>
      ipcRenderer.invoke(IPC.projectsUpdate, id, input) as Promise<Project>,
    remove: (id: string) => ipcRenderer.invoke(IPC.projectsRemove, id) as Promise<void>,
    start: (id: string) => ipcRenderer.invoke(IPC.projectsStart, id) as Promise<StartResult>,
    stop: (id: string) => ipcRenderer.invoke(IPC.projectsStop, id) as Promise<IpcResult>,
    startAll: () => ipcRenderer.invoke(IPC.projectsStartAll) as Promise<StartResult[]>,
    stopAll: () => ipcRenderer.invoke(IPC.projectsStopAll) as Promise<IpcResult[]>,
    open: (url: string) => ipcRenderer.invoke(IPC.projectsOpen, url) as Promise<void>,
    reveal: (id: string) => ipcRenderer.invoke(IPC.projectsReveal, id) as Promise<void>,
    detect: (folder: string) =>
      ipcRenderer.invoke(IPC.projectsDetect, folder) as Promise<DetectionResult>,
    pickFolder: () => ipcRenderer.invoke(IPC.projectsPickFolder) as Promise<DetectionResult | null>,
    logs: (id: string) => ipcRenderer.invoke(IPC.projectsLogs, id) as Promise<LogLine[]>,
    clearLogs: (id: string) => ipcRenderer.invoke(IPC.projectsClearLogs, id) as Promise<void>
  },
  settings: {
    update: (patch: Partial<Omit<AppSettings, 'windowBounds'>>) =>
      ipcRenderer.invoke(IPC.settingsUpdate, patch) as Promise<AppSettings>,
    setHotkey: (hotkey: string, enabled: boolean) =>
      ipcRenderer.invoke(IPC.settingsSetHotkey, { hotkey, enabled }) as Promise<HotkeyResult>,
    suspendHotkey: () => ipcRenderer.invoke(IPC.settingsSuspendHotkey) as Promise<void>,
    resumeHotkey: () => ipcRenderer.invoke(IPC.settingsResumeHotkey) as Promise<void>
  },
  window: {
    setCollapsed: (collapsed: boolean) =>
      ipcRenderer.invoke(IPC.windowSetCollapsed, collapsed) as Promise<void>,
    hide: () => ipcRenderer.invoke(IPC.windowHide) as Promise<void>,
    show: () => ipcRenderer.invoke(IPC.windowShow) as Promise<void>
  },
  db: {
    retry: () => ipcRenderer.invoke(IPC.dbRetry) as Promise<DbState>
  },
  app: {
    openStartupSettings: () => ipcRenderer.invoke(IPC.appOpenStartupSettings) as Promise<void>
  },
  clipboard: {
    write: (text: string) => ipcRenderer.invoke(IPC.copyText, text) as Promise<void>
  },
  events: {
    onProjects: (callback) => subscribe<Project[]>(EVENTS.projects, callback),
    onRuntime: (callback) => subscribe<Runtime>(EVENTS.runtime, callback),
    onRuntimeSnapshot: (callback) => subscribe<Runtime[]>(EVENTS.runtimeSnapshot, callback),
    onLogs: (callback) => subscribe<{ projectId: string; lines: LogLine[] }>(EVENTS.logs, callback),
    onSettings: (callback) => subscribe<AppSettings>(EVENTS.settings, callback),
    onDb: (callback) => subscribe<DbState>(EVENTS.db, callback),
    onToast: (callback) => subscribe<ToastPayload>(EVENTS.toast, callback),
    onCollapsed: (callback) => subscribe<boolean>(EVENTS.collapsed, callback),
    onNavigate: (callback) => {
      const listener = (
        _event: IpcRendererEvent,
        view: AppViewName,
        projectId?: string
      ): void => callback(view, projectId)
      ipcRenderer.on(EVENTS.navigate, listener)
      return () => ipcRenderer.removeListener(EVENTS.navigate, listener)
    }
  }
}

contextBridge.exposeInMainWorld('starter', api)
