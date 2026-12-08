import {
  app,
  clipboard,
  dialog,
  ipcMain,
  shell
} from 'electron'
import fs from 'node:fs'
import path from 'node:path'
import { ZodError } from 'zod'
import { EVENTS, IPC } from '@shared/ipc'
import { APP_NAME } from '@shared/constants'
import type {
  AppSettings,
  DbState,
  HotkeyResult,
  IpcResult,
  LogLine,
  Project,
  ProjectInput,
  StartResult,
  ToastPayload
} from '@shared/types'
import {
  createProject,
  getDbState,
  getProject,
  markProjectStarted,
  removeProject,
  updateProject
} from './db'
import { detectProject } from './detect'
import type { ProcessManager } from './process-manager'
import type { HotkeyManager } from './hotkeys'
import type { WindowController } from './window'
import { firstZodMessage, hotkeySchema, idSchema, projectInputSchema, settingsPatchSchema } from './schemas'

export interface IpcDeps {
  manager: ProcessManager
  hotkeys: HotkeyManager
  windowController: WindowController
  getSettings: () => AppSettings
  saveSettings: (patch: Partial<AppSettings>) => Promise<AppSettings>
  getProjects: () => Project[]
  setProjects: (projects: Project[]) => void
  send: (channel: string, payload?: unknown) => void
  toast: (toast: ToastPayload) => void
  refreshTray: () => void
  reconnect: () => Promise<DbState>
}

function stripIpcPrefix(message: string): string {
  return message.replace(/^Error invoking remote method '[^']+': (?:Error: )?/, '')
}

function fail(error: unknown): never {
  const message =
    error instanceof ZodError
      ? firstZodMessage(error)
      : error instanceof Error
        ? stripIpcPrefix(error.message)
        : String(error)
  throw new Error(message)
}

function isLocalHostname(hostname: string): boolean {
  const host = hostname.toLowerCase()
  return host === 'localhost' || host === '127.0.0.1' || host === '::1' || host === '[::1]'
}

function validateUrl(rawUrl: string, hasPort: boolean): string {
  const url = rawUrl.trim()
  if (!url) {
    if (hasPort) throw new Error('A URL is required when a port is set.')
    return ''
  }
  let parsed: URL
  try {
    parsed = new URL(url)
  } catch {
    throw new Error('That URL is not valid. Use something like http://localhost:3000.')
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error('Use an http:// or https:// URL.')
  }
  if (!isLocalHostname(parsed.hostname)) {
    throw new Error(`${APP_NAME} is for localhost projects. Use a localhost or 127.0.0.1 URL.`)
  }
  return url
}

async function validateFolder(rawPath: string): Promise<string> {
  if (!path.isAbsolute(rawPath)) {
    throw new Error('Choose the project folder with the Browse button.')
  }
  const folder = path.normalize(rawPath)
  let stat
  try {
    stat = await fs.promises.stat(folder)
  } catch {
    throw new Error('That project folder could not be found.')
  }
  if (!stat.isDirectory()) throw new Error('That project path is not a folder.')
  try {
    const text = await fs.promises.readFile(path.join(folder, 'package.json'), 'utf8')
    JSON.parse(text)
  } catch {
    throw new Error('That folder needs a readable package.json to be added.')
  }
  return folder
}

async function normalizeProjectInput(raw: ProjectInput): Promise<ProjectInput> {
  const folder = await validateFolder(raw.path)
  const url = validateUrl(raw.url, raw.port != null)
  return { ...raw, path: folder, url }
}

function broadcastProjects(deps: IpcDeps, projects: Project[]): void {
  deps.setProjects(projects)
  deps.send(EVENTS.projects, projects)
  deps.refreshTray()
}

export function registerIpc(deps: IpcDeps): void {
  ipcMain.handle(IPC.bootstrap, async () => {
    const settings = deps.getSettings()
    const projects = deps.getProjects()
    const hotkey = deps.hotkeys.getState()
    return {
      projects,
      runtimes: deps.manager.snapshot(projects),
      settings,
      db: getDbState(),
      app: {
        name: APP_NAME,
        version: app.getVersion(),
        platform: process.platform,
        isPackaged: app.isPackaged,
        isStore: Boolean(process.windowsStore)
      },
      collapsed: deps.windowController.currentCollapsed,
      hotkeyRegistered: hotkey.registered,
      hotkeyError: hotkey.error
    }
  })

  ipcMain.handle(IPC.copyText, (_event, text: unknown) => {
    if (typeof text !== 'string') throw new Error('Nothing to copy.')
    clipboard.writeText(text.slice(0, 2_000_000))
  })

  ipcMain.handle(IPC.projectsList, () => deps.getProjects())

  ipcMain.handle(IPC.projectsCreate, async (_event, raw: unknown) => {
    try {
      const parsed = projectInputSchema.parse(raw)
      const input = await normalizeProjectInput(parsed)
      const duplicate = deps
        .getProjects()
        .find(
          (project) =>
            project.path.toLowerCase() === input.path.toLowerCase() &&
            project.command === input.command
        )
      if (duplicate) throw new Error(`"${duplicate.name}" is already on the board for that command.`)
      const project = await createProject(input)
      broadcastProjects(deps, [...deps.getProjects(), project])
      return project
    } catch (error) {
      fail(error)
    }
  })

  ipcMain.handle(IPC.projectsUpdate, async (_event, rawId: unknown, raw: unknown) => {
    try {
      const id = idSchema.parse(rawId)
      const parsed = projectInputSchema.parse(raw)
      const input = await normalizeProjectInput(parsed)
      const existing = deps.getProjects().find((project) => project.id === id)
      if (!existing) throw new Error('That project is no longer on the board.')
      const project = await updateProject(id, input)
      deps.manager.updateProject(project)
      broadcastProjects(
        deps,
        deps.getProjects().map((candidate) => (candidate.id === id ? project : candidate))
      )
      return project
    } catch (error) {
      fail(error)
    }
  })

  ipcMain.handle(IPC.projectsRemove, async (_event, rawId: unknown) => {
    try {
      const id = idSchema.parse(rawId)
      const existing = deps.getProjects().find((project) => project.id === id)
      if (!existing) return
      const runtime = deps.manager.getRuntime(id)
      if (runtime.alive) {
        const result = await deps.manager.stop(id)
        if (!result.ok) throw new Error(result.error ?? 'The project could not be stopped.')
      }
      await removeProject(id)
      deps.manager.forget(id)
      broadcastProjects(
        deps,
        deps.getProjects().filter((project) => project.id !== id)
      )
    } catch (error) {
      fail(error)
    }
  })

  ipcMain.handle(IPC.projectsStart, async (_event, rawId: unknown): Promise<StartResult> => {
    try {
      const id = idSchema.parse(rawId)
      let project = deps.getProjects().find((candidate) => candidate.id === id)
      if (!project) project = (await getProject(id)) ?? undefined
      if (!project) {
        return { ok: false, code: 'NOT_FOUND', error: 'That project no longer exists.', projectId: id }
      }
      const result = await deps.manager.start(project)
      if (result.ok) {
        void markProjectStarted(project.id).catch(() => undefined)
      }
      deps.refreshTray()
      return { ...result, projectId: project.id, projectName: project.name }
    } catch (error) {
      fail(error)
    }
  })

  ipcMain.handle(IPC.projectsStop, async (_event, rawId: unknown): Promise<IpcResult> => {
    try {
      const id = idSchema.parse(rawId)
      const result = await deps.manager.stop(id)
      deps.refreshTray()
      return result
    } catch (error) {
      fail(error)
    }
  })

  ipcMain.handle(IPC.projectsStartAll, async (): Promise<StartResult[]> => {
    const results: StartResult[] = []
    for (const project of deps.getProjects()) {
      if (deps.manager.getRuntime(project.id).alive) continue
      const result = await deps.manager.start(project)
      results.push({ ...result, projectId: project.id, projectName: project.name })
      if (result.ok) void markProjectStarted(project.id).catch(() => undefined)
    }
    deps.refreshTray()
    return results
  })

  ipcMain.handle(IPC.projectsStopAll, async (): Promise<IpcResult[]> => {
    const results = await deps.manager.stopAll()
    deps.refreshTray()
    return results
  })

  ipcMain.handle(IPC.projectsOpen, async (_event, rawUrl: unknown) => {
    if (typeof rawUrl !== 'string') throw new Error('No URL to open.')
    const url = validateUrl(rawUrl, true)
    await shell.openExternal(url)
  })

  ipcMain.handle(IPC.projectsReveal, async (_event, rawId: unknown) => {
    const id = idSchema.parse(rawId)
    const project =
      deps.getProjects().find((candidate) => candidate.id === id) ?? (await getProject(id))
    if (!project) throw new Error('That project no longer exists.')
    const error = await shell.openPath(project.path)
    if (error) throw new Error(error)
  })

  ipcMain.handle(IPC.projectsDetect, async (_event, folder: unknown) => {
    if (typeof folder !== 'string') throw new Error('Choose a project folder first.')
    return detectProject(folder)
  })

  ipcMain.handle(IPC.projectsPickFolder, async () => {
    const win = deps.windowController.browserWindow
    const options = {
      title: 'Choose a Node project folder',
      properties: ['openDirectory'] as Array<'openDirectory'>,
      buttonLabel: 'Choose project'
    }
    const result = win
      ? await dialog.showOpenDialog(win, options)
      : await dialog.showOpenDialog(options)
    if (result.canceled || !result.filePaths[0]) return null
    return detectProject(result.filePaths[0])
  })

  ipcMain.handle(IPC.projectsLogs, async (_event, rawId: unknown): Promise<LogLine[]> => {
    const id = idSchema.parse(rawId)
    return deps.manager.logs(id)
  })

  ipcMain.handle(IPC.projectsClearLogs, async (_event, rawId: unknown) => {
    const id = idSchema.parse(rawId)
    await deps.manager.clearLogs(id)
  })

  ipcMain.handle(IPC.settingsUpdate, async (_event, rawPatch: unknown) => {
    try {
      const patch = settingsPatchSchema.parse(rawPatch)
      return await deps.saveSettings(patch)
    } catch (error) {
      fail(error)
    }
  })

  ipcMain.handle(IPC.settingsSetHotkey, async (_event, raw: unknown): Promise<HotkeyResult> => {
    try {
      const { hotkey, enabled } = hotkeySchema.parse(raw)
      const current = deps.getSettings()
      const state = deps.hotkeys.apply(hotkey, enabled)
      if (enabled && !state.registered) {
        return {
          ok: false,
          error: state.error ?? 'That shortcut could not be registered.',
          settings: current,
          hotkeyRegistered: false
        }
      }
      const saved = await deps.saveSettings({
        hotkey: state.accelerator ?? hotkey,
        hotkeyEnabled: enabled
      })
      return {
        ok: true,
        settings: saved,
        hotkeyRegistered: state.registered
      }
    } catch (error) {
      fail(error)
    }
  })

  ipcMain.handle(IPC.settingsSuspendHotkey, () => {
    deps.hotkeys.suspend()
  })

  ipcMain.handle(IPC.settingsResumeHotkey, () => {
    deps.hotkeys.resume()
  })

  ipcMain.handle(IPC.windowSetCollapsed, (_event, collapsed: unknown) => {
    deps.windowController.setCollapsed(Boolean(collapsed))
    deps.refreshTray()
  })

  ipcMain.handle(IPC.windowHide, () => {
    deps.windowController.hide()
    deps.refreshTray()
  })

  ipcMain.handle(IPC.windowShow, () => {
    deps.windowController.show(true)
    deps.refreshTray()
  })

  ipcMain.handle(IPC.appOpenStartupSettings, async () => {
    // Windows Settings > Apps > Startup: where a Store app's startup task is switched on.
    await shell.openExternal('ms-settings:startupapps')
  })

  ipcMain.handle(IPC.dbRetry, async (): Promise<DbState> => {
    const state = await deps.reconnect()
    if (state.status === 'connected') {
      deps.send(EVENTS.db, state)
      deps.send(EVENTS.projects, deps.getProjects())
      deps.send(EVENTS.settings, deps.getSettings())
    } else {
      deps.send(EVENTS.db, state)
    }
    return state
  })
}
