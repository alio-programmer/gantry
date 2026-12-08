export const IPC = {
  bootstrap: 'app:bootstrap',
  copyText: 'app:copy-text',

  projectsList: 'projects:list',
  projectsCreate: 'projects:create',
  projectsUpdate: 'projects:update',
  projectsRemove: 'projects:remove',
  projectsStart: 'projects:start',
  projectsStop: 'projects:stop',
  projectsStartAll: 'projects:start-all',
  projectsStopAll: 'projects:stop-all',
  projectsOpen: 'projects:open',
  projectsReveal: 'projects:reveal',
  projectsDetect: 'projects:detect',
  projectsPickFolder: 'projects:pick-folder',
  projectsLogs: 'projects:logs',
  projectsClearLogs: 'projects:clear-logs',

  settingsUpdate: 'settings:update',
  settingsSetHotkey: 'settings:set-hotkey',
  settingsSuspendHotkey: 'settings:suspend-hotkey',
  settingsResumeHotkey: 'settings:resume-hotkey',

  windowSetCollapsed: 'window:set-collapsed',
  windowHide: 'window:hide',
  windowShow: 'window:show',

  dbRetry: 'db:retry',

  appOpenStartupSettings: 'app:open-startup-settings'
} as const

export const EVENTS = {
  projects: 'evt:projects',
  runtime: 'evt:runtime',
  runtimeSnapshot: 'evt:runtime-snapshot',
  logs: 'evt:logs',
  settings: 'evt:settings',
  db: 'evt:db',
  toast: 'evt:toast',
  collapsed: 'evt:collapsed',
  navigate: 'evt:navigate'
} as const

export const EVENT_CHANNELS = Object.values(EVENTS)
