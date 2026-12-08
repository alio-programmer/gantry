// Stands in for the app's own preload (src/preload/index.ts): it exposes window.starter backed
// by demo data. The renderer then runs exactly as it does in the app, including the transparent
// window background. Nothing here touches storage, processes or the network.
'use strict'

const { contextBridge } = require('electron')
const { buildDemo } = require('./demo-data.cjs')

const option = (name, fallback) => {
  const prefix = `--gantry-${name}=`
  const found = process.argv.find((value) => value.startsWith(prefix))
  return found ? found.slice(prefix.length) : fallback
}

const scenario = option('scenario', 'mixed')
const demo = buildDemo(scenario)
const runtimes = new Map(demo.runtimes.map((item) => [item.projectId, item]))

const settings = {
  hotkey: 'Control+Alt+Space',
  hotkeyEnabled: true,
  launchOnLogin: false,
  autoOpenBrowser: true,
  notifyOnReady: true,
  startCollapsed: false,
  windowBounds: null
}

// The portable download saves to a local file (src/main/db.ts). The user folder is made up.
const db = {
  kind: 'file',
  status: 'connected',
  uri: 'C:\\Users\\you\\AppData\\Roaming\\Gantry\\gantry-data.json',
  database: '',
  error: null
}

const channels = {}
const subscribe = (name) => (callback) => {
  channels[name] = channels[name] ?? new Set()
  channels[name].add(callback)
  return () => channels[name].delete(callback)
}
const emit = (name, ...payload) => {
  for (const callback of channels[name] ?? []) callback(...payload)
}

const nothing = async () => undefined

contextBridge.exposeInMainWorld('starter', {
  bootstrap: async () => ({
    projects: demo.projects,
    runtimes: [...runtimes.values()],
    settings: { ...settings },
    db,
    app: {
      name: 'Gantry',
      version: option('version', '0.1.0'),
      platform: 'win32',
      isPackaged: true,
      isStore: false
    },
    collapsed: option('collapsed', '0') === '1',
    hotkeyRegistered: true,
    hotkeyError: null
  }),
  projects: {
    list: async () => demo.projects,
    create: nothing,
    update: nothing,
    remove: nothing,
    // Only the "port in use" capture presses play.
    start: async (id) => {
      const project = demo.projects.find((item) => item.id === id)
      return {
        ok: false,
        code: 'PORT_IN_USE',
        error: `Port ${project.port} is already in use.`,
        url: project.url,
        projectId: id,
        projectName: project.name
      }
    },
    stop: async () => ({ ok: true }),
    startAll: async () => [],
    stopAll: async () => [],
    open: nothing,
    reveal: nothing,
    detect: async () => demo.storefront,
    pickFolder: async () => demo.picked,
    logs: async (id) => demo.logs[id] ?? [],
    clearLogs: nothing
  },
  settings: {
    update: async (patch) => Object.assign(settings, patch),
    setHotkey: async () => ({ ok: true, settings, hotkeyRegistered: true }),
    suspendHotkey: nothing,
    resumeHotkey: nothing
  },
  window: { setCollapsed: nothing, hide: nothing, show: nothing },
  db: { retry: async () => db },
  app: { openStartupSettings: nothing },
  clipboard: { write: nothing },
  events: {
    onProjects: subscribe('projects'),
    onRuntime: subscribe('runtime'),
    onRuntimeSnapshot: subscribe('runtimeSnapshot'),
    onLogs: subscribe('logs'),
    onSettings: subscribe('settings'),
    onDb: subscribe('db'),
    onToast: subscribe('toast'),
    onCollapsed: subscribe('collapsed'),
    onNavigate: subscribe('navigate')
  }
})

// Lets the capture script stage the moment a starting server answers its port, which is what
// makes the app raise its own "is live" toast.
contextBridge.exposeInMainWorld('gantryStage', {
  becomeReady: (projectId) => {
    const current = runtimes.get(projectId)
    const next = { ...current, status: 'running', alive: true, readyAt: Date.now() }
    runtimes.set(projectId, next)
    emit('runtime', next)
  }
})
