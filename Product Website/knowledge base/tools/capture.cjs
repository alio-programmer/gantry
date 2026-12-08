// Electron main script that photographs the real Gantry renderer at high resolution.
//
// Run through run.mjs, which builds the app into a temporary folder first.
//   electron capture.cjs --build=<built app dir> --out=<output dir> --version=<x.y.z>
//     [--work=<temp dir>] [--only=<shot name>]
//
// Panels are captured with a transparent background (the real window is transparent too).
// Device scale is emulated through the DevTools protocol, so the size of the physical
// screen does not matter. Each window is offscreen: nothing appears on the desktop.
'use strict'

const { app, BrowserWindow } = require('electron')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const { pathToFileURL } = require('node:url')

const options = Object.fromEntries(
  process.argv
    .filter((value) => value.startsWith('--') && value.includes('='))
    .map((value) => [value.slice(2, value.indexOf('=')), value.slice(value.indexOf('=') + 1)])
)
const BUILD = path.resolve(options.build)
const OUT = path.resolve(options.out)
const VERSION = options.version ?? '0.1.0'
const ONLY = options.only ?? null

// run.mjs passes a work folder so it can delete it once Electron has let go of it.
const WORK = options.work
  ? path.resolve(options.work)
  : fs.mkdtempSync(path.join(os.tmpdir(), 'gantry-capture-'))
app.setPath('userData', path.join(WORK, 'user-data'))
app.disableHardwareAcceleration()
// Keeps captured colours identical to the hex tokens on any monitor.
app.commandLine.appendSwitch('force-color-profile', 'srgb')
app.on('window-all-closed', () => {})

const PANEL = { width: 372, height: 568 }
const PILL = { width: 372, height: 64 }

// Stills must not catch an animation half way, so every animation rests on its final frame.
const FREEZE_CSS = `
  *, *::before, *::after { transition: none !important; caret-color: transparent !important; }
  .lamp-pulse, .flap, .toast-enter, .sheet-enter, .menu-enter, .animate-spin { animation: none !important; }
  .status-ring::after { animation: none !important; transform: scale(1.08); opacity: 0.55; }
`

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

/** Fails loudly instead of hanging if Chromium never answers. */
const within = (promise, label, ms = 20000) =>
  Promise.race([
    promise,
    new Promise((_, reject) => setTimeout(() => reject(new Error(`Timed out: ${label}`)), ms))
  ])

/** Attaches DevTools and emulates the viewport. A blank page must load first, or the call stalls. */
async function emulate(win, width, height, scale, { clear = false } = {}) {
  await within(win.loadURL('about:blank'), 'blank page')
  const devtools = win.webContents.debugger
  devtools.attach('1.3')
  const send = (method, params) => within(devtools.sendCommand(method, params), method)
  await send('Emulation.setDeviceMetricsOverride', {
    width,
    height,
    deviceScaleFactor: scale,
    mobile: false
  })
  if (clear) {
    await send('Emulation.setDefaultBackgroundColorOverride', {
      color: { r: 0, g: 0, b: 0, a: 0 }
    })
  }
  return send
}
const run = (win, code) => win.webContents.executeJavaScript(code, true)

async function waitFor(win, expression, label) {
  for (let attempt = 0; attempt < 100; attempt += 1) {
    if (await run(win, `Boolean(${expression})`)) return
    await sleep(50)
  }
  throw new Error(`Timed out waiting for ${label}`)
}

const byLabel = (label) => `document.querySelector('[aria-label="${label}"]')`
const byText = (selector, text) =>
  `[...document.querySelectorAll('${selector}')].find((el) => el.textContent.trim() === '${text}')`

async function click(win, expression, label) {
  await waitFor(win, expression, label)
  await run(win, `(${expression}).click()`)
  await sleep(250)
}

const blur = (win) => run(win, 'document.activeElement && document.activeElement.blur()')

const row = (name) => `${byLabel(`More options for ${name}`)}.closest('.group.relative')`

/** Full panel screens. `ready` is an expression that is true once the screen has rendered. */
const panels = [
  { name: '01-board-mixed-states', scenario: 'mixed', ready: byLabel('More options for Orders API') },
  { name: '02-board-all-live', scenario: 'all-live', ready: byLabel('More options for Orders API') },
  { name: '03-board-one-starting', scenario: 'starting', ready: byLabel('More options for Orders API') },
  { name: '04-board-all-idle', scenario: 'idle', ready: byLabel('More options for Orders API') },
  {
    name: '05-board-ready-toast',
    scenario: 'mixed',
    ready: byLabel('More options for Orders API'),
    async prepare(win) {
      await run(win, `window.gantryStage.becomeReady('p2')`)
      await waitFor(win, `document.querySelector('.toast-enter')`, 'ready toast')
    }
  },
  {
    name: '06-board-port-in-use-toast',
    scenario: 'mixed',
    ready: byLabel('More options for Orders API'),
    async prepare(win) {
      await click(win, byLabel('Start Docs Site'), 'start button')
      await waitFor(win, `document.querySelector('.toast-enter')`, 'port toast')
      await blur(win)
    }
  },
  {
    name: '07-board-row-menu',
    scenario: 'mixed',
    ready: byLabel('More options for Orders API'),
    async prepare(win) {
      await click(win, byLabel('More options for Storefront'), 'overflow button')
      await waitFor(win, `document.querySelector('[role="menu"]')`, 'row menu')
      await blur(win)
    }
  },
  { name: '08-board-node-missing', scenario: 'node-missing', ready: byLabel('More options for Docs Site') },
  { name: '09-empty-first-run', scenario: 'empty', ready: byText('button', 'Add a project') },
  {
    name: '10-add-project-blank',
    scenario: 'mixed',
    query: { view: 'add' },
    ready: `document.querySelector('#project-folder')`
  },
  {
    name: '11-add-project-detected',
    scenario: 'mixed',
    query: { view: 'add' },
    ready: `document.querySelector('#project-folder')`,
    async prepare(win) {
      await click(win, byText('button', 'Browse'), 'Browse button')
      await waitFor(win, `document.body.innerText.includes('Port from vite.config.ts')`, 'detection')
      await blur(win)
    }
  },
  {
    name: '12-edit-project',
    scenario: 'mixed',
    query: { view: 'edit', project: 'p1' },
    ready: `document.body.innerText.includes('Port from Next.js default')`,
    prepare: blur
  },
  {
    name: '13-logs-running',
    scenario: 'mixed',
    query: { view: 'logs', project: 'p1' },
    ready: `document.body.innerText.includes('GET /checkout')`
  },
  {
    name: '14-logs-failed',
    scenario: 'mixed',
    query: { view: 'logs', project: 'p4' },
    ready: `document.body.innerText.includes('DATABASE_URL')`
  },
  { name: '15-settings', scenario: 'mixed', query: { view: 'settings' }, ready: byLabel('Launch at login') },
  {
    name: '16-confirm-remove',
    scenario: 'mixed',
    ready: byLabel('More options for Docs Site'),
    async prepare(win) {
      await click(win, byLabel('More options for Docs Site'), 'overflow button')
      await click(win, byText('button[role="menuitem"]', 'Remove project…'), 'remove item')
      await blur(win)
    }
  },
  {
    name: '17-settings-storage',
    scenario: 'mixed',
    query: { view: 'settings' },
    ready: `document.body.innerText.includes('Local storage ready')`,
    async prepare(win) {
      await run(
        win,
        `(() => { const list = document.querySelector('.overflow-y-auto'); list.scrollTop = list.scrollHeight })()`
      )
      await sleep(250)
    }
  }
]

const pills = [
  { name: 'pill-mixed-states', scenario: 'mixed' },
  { name: 'pill-all-live', scenario: 'all-live' },
  { name: 'pill-one-starting', scenario: 'starting' },
  { name: 'pill-all-idle', scenario: 'idle' }
].map((pill) => ({
  ...pill,
  ...PILL,
  collapsed: true,
  ready: `document.querySelector('[aria-label^="Open the Gantry panel"]')`
}))

/** Close-ups at 4x for feature callouts. `clip` is an expression returning the element to frame. */
const details = [
  { name: 'header-live-count', scenario: 'mixed', ready: byLabel('More options for Orders API'), clip: `document.querySelector('header')` },
  { name: 'row-running', scenario: 'mixed', ready: byLabel('More options for Storefront'), clip: row('Storefront') },
  { name: 'row-starting', scenario: 'mixed', ready: byLabel('More options for Dashboard'), clip: row('Dashboard') },
  { name: 'row-stopped', scenario: 'mixed', ready: byLabel('More options for Docs Site'), clip: row('Docs Site') },
  { name: 'row-failed', scenario: 'mixed', ready: byLabel('More options for Orders API'), clip: row('Orders API') },
  { name: 'row-node-missing', scenario: 'node-missing', ready: byLabel('More options for Storefront'), clip: row('Storefront') },
  // One project in three states, cut to one shared height (79 CSS px, the row's bottom rule left
  // out) so the website can flip between them without the frame changing size.
  ...[
    ['row-dashboard-stopped', 'idle'],
    ['row-dashboard-starting', 'dashboard-starting'],
    ['row-dashboard-running', 'dashboard-live']
  ].map(([name, scenario]) => ({
    name,
    scenario,
    ready: byLabel('More options for Dashboard'),
    clip: row('Dashboard'),
    clipHeight: 79
  })),
  {
    name: 'toast-project-live',
    scenario: 'mixed',
    ready: byLabel('More options for Orders API'),
    prepare: panels.find((shot) => shot.name === '05-board-ready-toast').prepare,
    clip: `document.querySelector('.toast-enter')`
  },
  {
    name: 'add-detection-summary',
    scenario: 'mixed',
    query: { view: 'add' },
    ready: `document.querySelector('#project-folder')`,
    prepare: panels.find((shot) => shot.name === '11-add-project-detected').prepare,
    clip: `[...document.querySelectorAll('form div')].find((el) => el.className.includes('bg-well') && el.textContent.includes('Port from'))`
  }
]

async function photograph(shot, folder, scale) {
  const width = shot.width ?? PANEL.width
  const height = shot.height ?? PANEL.height
  const win = new BrowserWindow({
    width,
    height,
    useContentSize: true,
    show: false,
    frame: false,
    transparent: true,
    backgroundColor: '#00000000',
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
      offscreen: true,
      backgroundThrottling: false,
      additionalArguments: [
        `--gantry-scenario=${shot.scenario}`,
        `--gantry-collapsed=${shot.collapsed ? 1 : 0}`,
        `--gantry-version=${VERSION}`
      ]
    }
  })
  const errors = []
  win.webContents.on('console-message', (event) => {
    if (event.level === 'error') errors.push(event.message)
  })

  try {
    const send = await emulate(win, width, height, scale, { clear: true })
    await win.loadFile(path.join(BUILD, 'renderer', 'index.html'), { query: shot.query ?? {} })
    await win.webContents.insertCSS(FREEZE_CSS)
    await waitFor(win, shot.ready, `${shot.name} to render`)
    await run(win, 'document.fonts.ready.then(() => true)')
    if (shot.prepare) await shot.prepare(win)
    await run(win, 'document.fonts.ready.then(() => true)')
    await sleep(400)

    const fonts = await run(
      win,
      `[...new Set([...document.fonts].filter((f) => f.status === 'loaded').map((f) => f.family.replace(/["']/g, '')))]`
    )

    let clip
    if (shot.clip) {
      const box = await run(
        win,
        `(() => { const r = (${shot.clip}).getBoundingClientRect(); return { x: r.x, y: r.y, width: r.width, height: r.height } })()`
      )
      clip = { ...box, ...(shot.clipHeight ? { height: shot.clipHeight } : {}), scale: 1 }
    }

    const capture = await send('Page.captureScreenshot', {
      format: 'png',
      ...(clip ? { clip } : {})
    })
    const target = path.join(OUT, folder, `${shot.name}.png`)
    fs.mkdirSync(path.dirname(target), { recursive: true })
    fs.writeFileSync(target, Buffer.from(capture.data, 'base64'))
    console.log(
      `ok  ${folder}/${shot.name}.png  fonts=[${fonts.join(' | ')}]${errors.length ? `  console-errors=${JSON.stringify(errors)}` : ''}`
    )
  } finally {
    win.destroy()
  }
}

/** Ready-made layouts: the transparent captures placed on the brand's darkest surface. */
const compositions = [
  {
    // One panel on the right third, open space on the left for the landing page's headline.
    name: 'hero-panel-with-copy-space',
    width: 1920,
    height: 1200,
    scale: 2,
    layers: [{ file: 'panel/01-board-mixed-states.png', x: 1182, y: 174, w: 558, h: 852 }]
  },
  {
    name: 'trio-board-logs-add',
    width: 1920,
    height: 1080,
    scale: 2,
    layers: [
      { file: 'panel/01-board-mixed-states.png', x: 67, y: 114, w: 558, h: 852 },
      { file: 'panel/13-logs-running.png', x: 681, y: 114, w: 558, h: 852 },
      { file: 'panel/11-add-project-detected.png', x: 1295, y: 114, w: 558, h: 852 }
    ]
  },
  {
    // The collapsed pill above the open board, with the log view beside them.
    name: 'expanded-and-collapsed',
    width: 1920,
    height: 1080,
    scale: 2,
    layers: [
      { file: 'pill/pill-mixed-states.png', x: 374, y: 52, w: 558, h: 96 },
      { file: 'panel/01-board-mixed-states.png', x: 374, y: 176, w: 558, h: 852 },
      { file: 'panel/13-logs-running.png', x: 988, y: 52, w: 558, h: 852 }
    ]
  }
]

async function compose(layout) {
  const images = layout.layers
    .map((layer) => {
      const source = pathToFileURL(path.join(OUT, layer.file)).href
      return `<img src="${source}" style="position:absolute;left:${layer.x}px;top:${layer.y}px;width:${layer.w}px;height:${layer.h}px">`
    })
    .join('\n')
  const page = path.join(WORK, `${layout.name}.html`)
  fs.writeFileSync(
    page,
    `<!doctype html><meta charset="utf-8"><body style="margin:0;width:${layout.width}px;height:${layout.height}px;background:#0d0e09;overflow:hidden">${images}</body>`
  )
  const win = new BrowserWindow({
    width: layout.width,
    height: layout.height,
    useContentSize: true,
    show: false,
    frame: false,
    webPreferences: { offscreen: true, backgroundThrottling: false }
  })
  try {
    const send = await emulate(win, layout.width, layout.height, layout.scale)
    await win.loadFile(page)
    await waitFor(win, `[...document.images].every((i) => i.complete && i.naturalWidth > 0)`, 'images')
    await sleep(400)
    const capture = await send('Page.captureScreenshot', { format: 'png' })
    const target = path.join(OUT, 'compositions', `${layout.name}.png`)
    fs.mkdirSync(path.dirname(target), { recursive: true })
    fs.writeFileSync(target, Buffer.from(capture.data, 'base64'))
    console.log(`ok  compositions/${layout.name}.png`)
  } finally {
    win.destroy()
  }
}

async function main() {
  const wanted = (shot) => !ONLY || shot.name === ONLY
  for (const shot of panels.filter(wanted)) await photograph(shot, 'panel', 3)
  for (const shot of pills.filter(wanted)) await photograph(shot, 'pill', 3)
  for (const shot of details.filter(wanted)) await photograph(shot, 'details', 4)
  for (const layout of compositions.filter(wanted)) await compose(layout)
}

app
  .whenReady()
  .then(main)
  .then(() => {
    app.exit(0)
  })
  .catch((error) => {
    console.error(error)
    app.exit(1)
  })
