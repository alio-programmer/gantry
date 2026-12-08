// Regenerates the images in "Product Website/reference screenshot".
//
//   node "Product Website/knowledge base/tools/run.mjs"
//   node "Product Website/knowledge base/tools/run.mjs" --only=13-logs-running
//
// Run it from the project root, after `npm install`. It builds the current source into a
// temporary folder, so the project's out/ and dist/ are left alone, then photographs the real
// renderer with the demo data in demo-data.cjs. Nothing appears on screen.
//
// With --only, a composition is rebuilt from the captures already on disk, so after changing a
// panel that a composition uses, re-run that composition by name as well.
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { createRequire } from 'node:module'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url))
const root = path.resolve(here, '..', '..', '..')
const out = path.resolve(here, '..', '..', 'reference screenshot')
const require = createRequire(path.join(root, 'package.json'))
const { version } = require('./package.json')

const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'gantry-shots-'))
const build = path.join(temp, 'build')

function step(label, command, args, options) {
  console.log(`> ${label}`)
  const result = spawnSync(command, args, { stdio: 'inherit', timeout: 5 * 60_000, ...options })
  if (result.status !== 0) {
    throw new Error(`${label} failed (exit ${result.status ?? result.signal})`)
  }
}

try {
  const electronVite = path.join(
    path.dirname(require.resolve('electron-vite/package.json')),
    'bin',
    'electron-vite.js'
  )
  step('Build the app', process.execPath, [electronVite, 'build', '--outDir', build], {
    cwd: root
  })

  // Some editors and agent hosts set this, which would make Electron behave like plain Node.
  const env = { ...process.env }
  delete env.ELECTRON_RUN_AS_NODE

  step(
    'Capture',
    require('electron'),
    [
      path.join(here, 'capture.cjs'),
      `--build=${build}`,
      `--out=${out}`,
      `--work=${path.join(temp, 'work')}`,
      `--version=${version}`,
      ...process.argv.slice(2)
    ],
    { cwd: here, env }
  )
  console.log(`\nDone. Images are in ${out}`)
} finally {
  try {
    fs.rmSync(temp, { recursive: true, force: true })
  } catch {
    // Windows can hold a file for a moment after Electron exits. The OS cleans temp files later.
  }
}
