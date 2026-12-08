// Produces the Microsoft Store screenshots (1920x1080) from the real app.
//
//   npm run store:screenshots
//
// Runs the built app in its demo mode (mock projects; the real storage is never touched),
// captures each view at 1.5x, then composes them on a flat canvas with the brand's service
// line. The windows flash on screen for a few seconds each while they are captured.
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { createRequire } from 'node:module'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { decodePng } from './lib/png.mjs'
import { blit, encodePng, fill, rasterize } from './lib/raster.mjs'
import { COLORS } from './lib/brand.mjs'
import { serviceLine } from './lib/brand.mjs'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const require = createRequire(import.meta.url)
const SCALE = 1.5
const W = 1920
const H = 1080
const GAP = 56

const packageDir = (name) => path.dirname(require.resolve(`${name}/package.json`))
const node = process.execPath

function run(label, command, args, options = {}) {
  const result = spawnSync(command, args, { cwd: root, stdio: 'inherit', ...options })
  if (result.status !== 0) {
    console.error(`Step failed: ${label}`)
    process.exit(1)
  }
}

console.log('> Build the app bundles')
run('build', node, [path.join(packageDir('electron-vite'), 'bin', 'electron-vite.js'), 'build'])

const electron = require('electron')
const work = fs.mkdtempSync(path.join(os.tmpdir(), 'gantry-shots-'))

/** Launch the app once in capture mode and return the decoded PNGs it wrote. */
function capture(name, env) {
  const out = path.join(work, name)
  fs.mkdirSync(out, { recursive: true })
  console.log(`> Capture ${name}`)
  const result = spawnSync(electron, ['.', `--user-data-dir=${path.join(work, `${name}-data`)}`], {
    cwd: root,
    stdio: 'ignore',
    timeout: 90_000,
    env: {
      ...process.env,
      GANTRY_STORAGE: 'file', // never reach for a database in demo mode
      STARTER_DEMO: '1',
      STARTER_CAPTURE: out,
      GANTRY_CAPTURE_SCALE: String(SCALE),
      ...env
    }
  })
  if (result.status !== 0) {
    console.error(`Capture "${name}" failed (exit ${result.status}).`)
    process.exit(1)
  }
  const images = {}
  for (const file of fs.readdirSync(out)) {
    images[file.replace(/\.png$/, '')] = decodePng(fs.readFileSync(path.join(out, file)))
  }
  return images
}

// "store" is the Store flavour of the demo: local-file storage, Windows-managed startup.
const board = capture('board', { STARTER_DEMO_STATE: 'store' })
const logs = capture('logs', { STARTER_DEMO_STATE: 'store', STARTER_DEMO_VIEW: 'logs' })
const settings = capture('settings', { STARTER_DEMO_STATE: 'store', STARTER_DEMO_VIEW: 'settings' })
const add = capture('add', { STARTER_DEMO_STATE: 'store', STARTER_DEMO_VIEW: 'add' })
const empty = capture('empty', { STARTER_DEMO_STATE: 'empty' })

const panels = {
  board: board['state-store'],
  pill: board.collapsed,
  logs: logs.logs,
  settings: settings.settings,
  add: add.add,
  empty: empty['state-empty']
}
for (const [name, image] of Object.entries(panels)) {
  if (!image) {
    console.error(`Missing capture: ${name}`)
    process.exit(1)
  }
}

const LINE = [COLORS.live, COLORS.amber, COLORS.dust, COLORS.fault]

/** Lay columns out left to right, centred; each column stacks its panels top to bottom. */
function compose(file, columns, { align = 'center', gap = GAP } = {}) {
  const canvas = Buffer.alloc(W * H * 4)
  fill(canvas, COLORS.well)

  const sizes = columns.map((column) => ({
    width: Math.max(...column.map((p) => p.width)),
    height: column.reduce((sum, p) => sum + p.height, 0) + gap * (column.length - 1)
  }))
  const top = Math.round((H - Math.max(...sizes.map((s) => s.height))) / 2) - 24
  const totalWidth = sizes.reduce((sum, s) => sum + s.width, 0) + GAP * (columns.length - 1)
  let x = Math.round((W - totalWidth) / 2)
  columns.forEach((column, index) => {
    let y = align === 'top' ? top : Math.round((H - sizes[index].height) / 2) - 24
    for (const panel of column) {
      blit(canvas, W, panel.data, panel.width, panel.height, x + Math.round((sizes[index].width - panel.width) / 2), y)
      y += panel.height + gap
    }
    x += sizes[index].width + GAP
  })

  // The brand's service line, small, at the foot of the canvas.
  const line = rasterize(W, H, serviceLine(W / 2 - 130, H - 44, 260, 6, LINE, 6), 4)
  blit(canvas, W, line, W, H, 0, 0)

  const target = path.join(root, 'store', 'screenshots', file)
  fs.mkdirSync(path.dirname(target), { recursive: true })
  fs.writeFileSync(target, encodePng(W, H, canvas))
  console.log(`  wrote store/screenshots/${file}`)
}

compose('01-board-logs-settings.png', [[panels.board], [panels.logs], [panels.settings]])
compose('02-first-run-add-board.png', [[panels.empty], [panels.add], [panels.board]])
compose('03-expanded-and-collapsed.png', [[panels.pill, panels.board], [panels.logs]], {
  align: 'top',
  gap: 28
})

fs.rmSync(work, { recursive: true, force: true })
console.log('\nDone. Screenshots are 1920x1080 PNGs in store/screenshots/.')
