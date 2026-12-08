// Writes build/THIRD-PARTY-NOTICES.txt: licence texts that must travel with Gantry.
//
//   npm run notices
//
// Vite bundles the packages below into the renderer: the fonts as .woff/.woff2 files, React as
// code. They are devDependencies, so electron-builder does not pack their licence files, and a
// bundle carries none of its own. The SIL Open Font License asks that every copy of a font carries
// its copyright notice and the licence text, and the MIT licence asks the same of React, so the
// texts are copied here unchanged from the installed packages. electron-builder ships the result
// next to Gantry.exe (`extraFiles` in electron-builder.yml).
//
// Not listed on purpose: Electron and Chromium ship LICENSE.electron.txt and LICENSES.chromium.html,
// and every production dependency (mongodb, zod, lucide-react, clsx and what they depend on) is
// packed into app.asar together with its own licence file.
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const output = path.join(root, 'build', 'THIRD-PARTY-NOTICES.txt')

// Add a package here when the renderer starts bundling another font, image set or library that
// lives in devDependencies.
const PACKAGES = [
  '@fontsource/barlow-condensed',
  '@fontsource-variable/atkinson-hyperlegible-next',
  '@fontsource-variable/atkinson-hyperlegible-mono',
  'react',
  'react-dom',
  'scheduler'
]

const HEADER = [
  'THIRD-PARTY NOTICES',
  '',
  "Gantry's own licence is in LICENSE.gantry.txt. Gantry also contains the fonts and libraries",
  'listed below. Each licence text is copied unchanged from the package it came with. Electron',
  'and Chromium carry their own notices in LICENSE.electron.txt and LICENSES.chromium.html.'
].join('\n')

function fail(message) {
  console.error(`\n${message}\n`)
  process.exit(1)
}

function noticeFor(name) {
  const dir = path.join(root, 'node_modules', ...name.split('/'))
  let manifest
  try {
    manifest = JSON.parse(fs.readFileSync(path.join(dir, 'package.json'), 'utf8'))
  } catch {
    fail(`${name} is not installed, so its licence cannot be copied. Run npm install first.`)
  }
  const file = fs.readdirSync(dir).find((entry) => /^licen[cs]e(\.(md|txt))?$/i.test(entry))
  if (!file) {
    fail(`${name} has no licence file to copy. Add its licence text to this script, or drop it from PACKAGES.`)
  }
  const text = fs.readFileSync(path.join(dir, file), 'utf8').replace(/\r\n/g, '\n').trim()
  const rule = '='.repeat(78)
  const details = [`Licence: ${manifest.license ?? 'see the text below'}`]
  if (manifest.homepage) details.push(`Source: ${manifest.homepage}`)
  return [rule, `${manifest.name} ${manifest.version}`, details.join('   '), rule, '', text].join('\n')
}

const body = [HEADER, ...PACKAGES.map(noticeFor)].join('\n\n') + '\n'
fs.mkdirSync(path.dirname(output), { recursive: true })
fs.writeFileSync(output, body, 'utf8')
console.log(`Wrote ${path.relative(root, output)} (${PACKAGES.length} packages, ${body.length} characters)`)
