import { app, BrowserWindow, dialog, Menu, Notification, shell } from 'electron'
import fs from 'node:fs'
import path from 'node:path'
import { EVENTS } from '@shared/ipc'
import { APP_ID, APP_NAME, DATA_FILE_NAME } from '@shared/constants'
import {
  DEFAULT_SETTINGS,
  closeDb,
  configureStorage,
  connectDb,
  deleteRuntimeRecord,
  getDbState,
  getSettings,
  listProjects,
  listRuntimeRecords,
  markProjectStarted,
  onDbState,
  saveRuntimeRecord,
  saveWindowBounds,
  updateSettings
} from './db'
import { ProcessManager } from './process-manager'
import { WindowController } from './window'
import { TrayController } from './tray'
import { HotkeyManager } from './hotkeys'
import { registerIpc } from './ipc'
import { adoptDesktopPath } from './shell-path'
import type { AppSettings, DbState, Project, ToastPayload } from '@shared/types'
import appIcon from '../../resources/icon.png?asset'

const IS_MAC = process.platform === 'darwin'
const AUTOSTART = process.argv.includes('--autostart')
const CAPTURE_DIR = process.env.STARTER_CAPTURE ?? null
const DEMO = process.env.STARTER_DEMO === '1'
const DEMO_STATE = process.env.STARTER_DEMO_STATE ?? null
const DEMO_VIEW = process.env.STARTER_DEMO_VIEW ?? null

// Capture mode renders at a fixed scale so screenshots are reproducible (1 = pixel exact;
// the Store screenshot script uses 1.5 so a panel stays crisp on a 1920x1080 canvas).
const CAPTURE_SCALE = Number(process.env.GANTRY_CAPTURE_SCALE) || 1
if (CAPTURE_DIR) {
  app.commandLine.appendSwitch('force-device-scale-factor', String(CAPTURE_SCALE))
}

if (process.env.STARTER_DEBUG_PORT) {
  app.commandLine.appendSwitch('remote-debugging-port', process.env.STARTER_DEBUG_PORT)
}

let settings: AppSettings = { ...DEFAULT_SETTINGS }
let projects: Project[] = []
let windowController: WindowController | null = null
let trayController: TrayController | null = null
let hotkeys: HotkeyManager | null = null
let manager: ProcessManager | null = null
let allowQuit = false
let cleanupStarted = false

app.setName(APP_NAME)
// Windows only (the method does not exist elsewhere). A Microsoft Store (MSIX) package gets its
// AppUserModelID from the package identity. Overriding it would detach toast notifications from
// the app, so only set it elsewhere.
if (process.platform === 'win32' && !process.windowsStore) app.setAppUserModelId(APP_ID)

const hasLock = app.requestSingleInstanceLock()
if (!hasLock) {
  app.quit()
}

function send(channel: string, ...payload: unknown[]): void {
  windowController?.send(channel, ...payload)
}

function toast(payload: ToastPayload): void {
  send(EVENTS.toast, payload)
}

function refreshTray(): void {
  trayController?.update()
}

function isBackground(): boolean {
  if (!windowController) return true
  return !windowController.isVisible() || !windowController.isFocused()
}

function notify(
  title: string,
  body: string,
  onClick?: () => void
): void {
  if (!Notification.isSupported()) return
  try {
    const notification = new Notification({
      title,
      body,
      icon: appIcon,
      silent: false
    })
    notification.on('click', () => {
      windowController?.show(true)
      windowController?.setCollapsed(false)
      onClick?.()
    })
    notification.show()
  } catch {
    // Notifications are a bonus; never break a launch because of them.
  }
}

function applyLoginItem(enabled: boolean): void {
  if (IS_MAC) {
    if (!app.isPackaged) return
    try {
      // macOS keeps one switch per app (System Settings > General > Login Items). Only flip it when
      // it differs, so an ordinary launch neither re-registers the item nor posts another notice.
      if (app.getLoginItemSettings().openAtLogin !== enabled) {
        app.setLoginItemSettings({ openAtLogin: enabled })
      }
    } catch {
      // ignore unsupported environments
    }
    return
  }
  // Store packages cannot register a login item through the Run key (it is virtualised
  // inside the package). Windows owns startup for them: Settings > Apps > Startup.
  if (process.platform !== 'win32' || !app.isPackaged || process.windowsStore) return
  try {
    // In the portable build, process.execPath points at the temporary
    // extracted app. The stable path is the portable stub.
    const launchPath = process.env.PORTABLE_EXECUTABLE_FILE ?? process.execPath
    app.setLoginItemSettings({
      openAtLogin: enabled,
      path: launchPath,
      args: ['--autostart']
    })
  } catch {
    // ignore unsupported environments
  }
}

async function saveSettings(patch: Partial<AppSettings>): Promise<AppSettings> {
  const next = await updateSettings(patch)
  settings = next
  if (patch.launchOnLogin !== undefined) {
    applyLoginItem(next.launchOnLogin)
  }
  send(EVENTS.settings, settings)
  refreshTray()
  return settings
}

async function reconnect(): Promise<DbState> {
  const state = await connectDb()
  if (state.status !== 'connected') {
    send(EVENTS.db, state)
    return state
  }

  settings = await getSettings().catch(() => settings)
  projects = await listProjects().catch(() => projects)
  applyLoginItem(settings.launchOnLogin)
  send(EVENTS.db, state)
  send(EVENTS.settings, settings)
  send(EVENTS.projects, projects)

  const records = await listRuntimeRecords().catch(() => [])
  if (manager) {
    await manager.restore(projects, records)
    send(EVENTS.runtimeSnapshot, manager.snapshot(projects))
  }
  refreshTray()
  return state
}

async function startAllProjects(): Promise<void> {
  if (!manager) return
  for (const project of projects) {
    if (manager.getRuntime(project.id).alive) continue
    const result = await manager.start(project)
    if (result.ok) void markProjectStarted(project.id).catch(() => undefined)
  }
  refreshTray()
}

async function stopAllProjects(): Promise<void> {
  if (!manager) return
  await manager.stopAll()
  refreshTray()
}

function openProjectUrl(project: Project): void {
  if (!project.url) return
  void shell.openExternal(project.url).catch((error: unknown) => {
    toast({
      kind: 'error',
      message: `Could not open ${project.url}`,
      detail: error instanceof Error ? error.message : String(error)
    })
  })
}

async function captureAndQuit(win: BrowserWindow): Promise<void> {
  if (!CAPTURE_DIR) return
  const dir = path.resolve(CAPTURE_DIR)
  await fs.promises.mkdir(dir, { recursive: true })
  const wait = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms))

  await wait(1800)
  const expanded = await win.webContents.capturePage()
  const baseName = DEMO_VIEW ?? (DEMO_STATE ? `state-${DEMO_STATE}` : 'expanded')
  await fs.promises.writeFile(
    path.join(dir, `${baseName}.png`),
    expanded.toPNG({ scaleFactor: CAPTURE_SCALE })
  )

  if (!DEMO_VIEW) {
    windowController?.setCollapsed(true)
    await wait(700)
    const collapsed = await win.webContents.capturePage()
    await fs.promises.writeFile(
      path.join(dir, 'collapsed.png'),
      collapsed.toPNG({ scaleFactor: CAPTURE_SCALE })
    )
  }

  allowQuit = true
  app.quit()
}

/**
 * Gantry is a menu-bar app on macOS, as it is a tray app on Windows: no Dock icon and no entry in
 * the app switcher. Packaged builds declare that in Info.plist (LSUIElement); this covers
 * `npm run dev`. The application menu is never shown, but macOS routes ⌘C, ⌘V, ⌘X, ⌘A, ⌘Z, ⌘W and
 * ⌘Q through it, so the Add project form needs these roles for text editing to work.
 */
function setUpMacApp(): void {
  app.dock?.hide()
  Menu.setApplicationMenu(
    Menu.buildFromTemplate([
      { role: 'appMenu' },
      { role: 'editMenu' },
      { label: 'Window', submenu: [{ role: 'close' }] }
    ])
  )
}

/** Windows passes --autostart from its Run key. A macOS login item cannot carry arguments, so ask. */
function launchedAtLogin(): boolean {
  if (AUTOSTART) return true
  if (!IS_MAC || !app.isPackaged) return false
  try {
    return app.getLoginItemSettings().wasOpenedAtLogin
  } catch {
    return false
  }
}

async function boot(): Promise<void> {
  if (IS_MAC) setUpMacApp()
  // Started first so the login shell runs while storage connects. Windows keeps its PATH as is.
  const desktopPathReady = adoptDesktopPath()
  configureStorage({
    dataFile: path.join(app.getPath('userData'), DATA_FILE_NAME),
    // electron-builder's portable launcher sets this variable. The isPackaged check stops a dev
    // run started from inside the portable app, which inherits it, from counting as one.
    portable: app.isPackaged && Boolean(process.env.PORTABLE_EXECUTABLE_FILE),
    // A packaged Mac app only ships as a download, so it stores to a file as well.
    packaged: app.isPackaged
  })
  await connectDb()
  settings = await getSettings().catch(() => ({ ...DEFAULT_SETTINGS }))
  projects = await listProjects().catch(() => [])
  // Everything below may start a server, restore one or look for npm, so it needs the full PATH.
  await desktopPathReady
  const autostart = launchedAtLogin()

  const logDir = path.join(app.getPath('userData'), 'logs')
  manager = new ProcessManager({
    logDir,
    store: {
      save: (record) => saveRuntimeRecord(record),
      remove: (projectId) => deleteRuntimeRecord(projectId)
    }
  })

  manager.on('runtime', (runtime) => {
    send(EVENTS.runtime, runtime)
    refreshTray()
  })
  manager.on('logs', (payload) => send(EVENTS.logs, payload))
  manager.on('ready', (project: Project) => {
    if (settings.autoOpenBrowser && project.autoOpen && project.url) {
      openProjectUrl(project)
    }
    if (settings.notifyOnReady && isBackground()) {
      notify(`${project.name} is live`, project.url || 'The dev server is ready.')
    }
    refreshTray()
  })
  manager.on('failed', (project: Project, message: string) => {
    if (settings.notifyOnReady && isBackground()) {
      notify(`${project.name} stopped`, message, () => {
        send(EVENTS.navigate, 'logs', project.id)
      })
    }
    refreshTray()
  })

  const records = await listRuntimeRecords().catch(() => [])
  await manager.restore(projects, records)

  onDbState((state) => {
    send(EVENTS.db, state)
  })

  windowController = new WindowController({
    initialCollapsed: autostart ? true : settings.startCollapsed,
    initialBounds: settings.windowBounds,
    preloadPath: path.join(__dirname, '../preload/index.js'),
    rendererUrl: process.env.ELECTRON_RENDERER_URL ?? null,
    indexHtml: path.join(__dirname, '../renderer/index.html'),
    autostart,
    query: {
      ...(DEMO ? { demo: DEMO_STATE || '1' } : {}),
      ...(DEMO_VIEW ? { view: DEMO_VIEW } : {})
    },
    onBoundsChange: (bounds) => {
      settings = { ...settings, windowBounds: bounds }
      void saveWindowBounds(bounds)
    }
  })

  hotkeys = new HotkeyManager(() => {
    windowController?.toggleVisibility()
    refreshTray()
  })
  hotkeys.apply(settings.hotkey, settings.hotkeyEnabled)

  registerIpc({
    manager,
    hotkeys,
    windowController,
    getSettings: () => settings,
    saveSettings,
    getProjects: () => projects,
    setProjects: (next) => {
      projects = next
    },
    send,
    toast,
    refreshTray,
    reconnect
  })

  const win = windowController.create()

  trayController = new TrayController({
    windowController,
    manager,
    projectCount: () => projects.length,
    getRuntimes: () => (manager ? manager.snapshot(projects) : []),
    onStartAll: () => void startAllProjects(),
    onStopAll: () => void stopAllProjects(),
    onOpenSettings: () => {
      if (!windowController) return
      windowController.show(true)
      windowController.setCollapsed(false)
      send(EVENTS.navigate, 'settings')
    },
    onQuit: () => app.quit()
  })

  applyLoginItem(settings.launchOnLogin)

  if (CAPTURE_DIR) {
    win.webContents.once('did-finish-load', () => {
      void captureAndQuit(win)
    })
  }
}

if (hasLock) {
  app.on('second-instance', () => {
    windowController?.show(true)
    refreshTray()
  })

  app.whenReady().then(boot).catch((error) => {
    console.error(`${APP_NAME} failed to start`, error)
    dialog.showErrorBox(
      `${APP_NAME} could not start`,
      error instanceof Error ? error.message : String(error)
    )
    app.quit()
  })

  app.on('activate', () => {
    windowController?.show(true)
    refreshTray()
  })

  app.on('window-all-closed', () => {
    // Tray application: keep running until the user quits.
  })

  app.on('before-quit', (event) => {
    windowController?.setQuitting()
    if (allowQuit) return
    if (cleanupStarted) {
      event.preventDefault()
      return
    }
    if (!manager || manager.liveCount() === 0) {
      allowQuit = true
      return
    }
    event.preventDefault()
    cleanupStarted = true
    const timeout = new Promise<void>((resolve) => setTimeout(resolve, 4000))
    Promise.race([manager.stopAll(), timeout]).finally(() => {
      allowQuit = true
      app.quit()
    })
  })

  app.on('will-quit', () => {
    hotkeys?.dispose()
    trayController?.destroy()
    void closeDb()
  })
}
