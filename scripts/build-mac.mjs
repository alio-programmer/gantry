// Builds the macOS disk image for Gantry: one universal .dmg (Apple silicon and Intel) in dist/mac.
//
//   npm run dist:mac
//
// Apple's packaging and signing tools only exist on macOS, so this runs on a Mac: your own, or the
// GitHub-hosted one in .github/workflows/build-mac.yml. electron-builder refuses mac targets on
// Windows.
//
// Signing is chosen from the environment:
//   - Nothing set (the default): ad-hoc signed. Free, and enough for Apple silicon to run it, but
//     not notarized, so macOS asks each person to approve Gantry once (see README, "macOS").
//   - CSC_LINK (+ CSC_KEY_PASSWORD) or CSC_NAME: signed with that Developer ID certificate, and
//     notarized too when APPLE_ID, APPLE_APP_SPECIFIC_PASSWORD and APPLE_TEAM_ID are set. This
//     needs a paid Apple Developer Program membership.
import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { createRequire } from 'node:module'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const require = createRequire(import.meta.url)
const output = path.join('dist', 'mac')

function fail(message) {
  console.error(`\n${message}\n`)
  process.exit(1)
}

function run(label, command, args) {
  console.log(`\n> ${label}`)
  const result = spawnSync(command, args, { cwd: root, stdio: 'inherit' })
  if (result.status !== 0) fail(`Step failed: ${label}`)
}

if (process.platform !== 'darwin') {
  fail(
    'The Mac app can only be built on macOS (Apple\'s packaging tools do not run on Windows).\n' +
      'Run the "Build macOS app" GitHub Actions workflow, or run `npm run dist:mac` on a Mac.'
  )
}

// GitHub passes an unset secret as an empty string; treat that as not set.
const SIGNING_VARIABLES = [
  'CSC_LINK',
  'CSC_KEY_PASSWORD',
  'CSC_NAME',
  'APPLE_ID',
  'APPLE_APP_SPECIFIC_PASSWORD',
  'APPLE_TEAM_ID'
]
for (const name of SIGNING_VARIABLES) {
  if (process.env[name] === '') delete process.env[name]
}

const developerId = Boolean(process.env.CSC_LINK || process.env.CSC_NAME)
const notarize = developerId && Boolean(process.env.APPLE_ID && process.env.APPLE_APP_SPECIFIC_PASSWORD && process.env.APPLE_TEAM_ID)
console.log(
  developerId
    ? `Signing with a Developer ID certificate${notarize ? ', then notarizing with Apple' : ' (not notarized: the APPLE_* variables are missing)'}.`
    : 'Ad-hoc signing (no Developer ID certificate set). macOS will ask people to approve Gantry once.'
)

const packageDir = (name) => path.dirname(require.resolve(`${name}/package.json`))
const node = process.execPath
run('Generate icons', node, [path.join(root, 'scripts', 'generate-icons.mjs')])
run('Write the third-party licence notices', node, [path.join(root, 'scripts', 'generate-notices.mjs')])
run('Build the app bundles', node, [path.join(packageDir('electron-vite'), 'bin', 'electron-vite.js'), 'build'])

console.log('\n> Package the disk image')
const { build } = require('electron-builder')
try {
  await build({
    projectDir: root,
    mac: [],
    publish: 'never',
    config: {
      directories: { output },
      // Ad-hoc: an identity of "-" signs without a certificate. The hardened runtime only matters
      // for notarization, which an ad-hoc build cannot have, so it stays off there.
      mac: developerId ? {} : { identity: '-', hardenedRuntime: false, notarize: false }
    }
  })
} catch (error) {
  fail(`Packaging failed: ${error instanceof Error ? error.message : String(error)}`)
}

const outDir = path.join(root, output)
const images = fs.existsSync(outDir) ? fs.readdirSync(outDir).filter((name) => name.endsWith('.dmg')) : []
if (images.length === 0) fail(`Build finished but no .dmg was found in ${output}.`)
console.log('\nDone:')
for (const name of images) {
  const file = path.join(outDir, name)
  const bytes = fs.readFileSync(file)
  const mb = (bytes.length / 1024 / 1024).toFixed(0)
  const sha = crypto.createHash('sha256').update(bytes).digest('hex')
  console.log(`  ${path.join(output, name)}  ${mb} MB  sha256 ${sha}`)
}
