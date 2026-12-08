// Builds the Microsoft Store package (.appx) for Gantry.
//
//   npm run dist:store            real build, identity read from store/identity.json
//   npm run dist:store -- --smoke  pipeline check with a throwaway identity (NOT uploadable)
//
// The Store re-signs the package, so no certificate is needed to submit. The
// identity must match what Partner Center reserved for the app, or the upload
// is rejected.
import fs from 'node:fs'
import path from 'node:path'
import { createRequire } from 'node:module'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const require = createRequire(import.meta.url)
const smoke = process.argv.includes('--smoke')

function fail(message) {
  console.error(`\n${message}\n`)
  process.exit(1)
}

function run(label, command, args) {
  console.log(`\n> ${label}`)
  const result = spawnSync(command, args, { cwd: root, stdio: 'inherit' })
  if (result.status !== 0) fail(`Step failed: ${label}`)
}

let identity
if (smoke) {
  identity = {
    identityName: 'Gantry.SmokeTest',
    publisher: 'CN=GantrySmokeTest',
    publisherDisplayName: 'Gantry Smoke Test'
  }
  console.log('SMOKE BUILD: throwaway identity. The package it produces cannot be submitted.')
} else {
  const file = path.join(root, 'store', 'identity.json')
  try {
    identity = JSON.parse(fs.readFileSync(file, 'utf8'))
  } catch {
    fail(`Could not read ${file}.`)
  }

  const problems = []
  if (!/^[A-Za-z0-9.-]{3,50}$/.test(identity.identityName ?? '') || /REPLACE/.test(identity.identityName)) {
    problems.push('identityName  (Partner Center: Product identity > Package/Identity/Name)')
  }
  if (!/^CN=.+/.test(identity.publisher ?? '') || /REPLACE/.test(identity.publisher)) {
    problems.push('publisher  (Product identity > Package/Identity/Publisher, starts with CN=)')
  }
  if (!identity.publisherDisplayName || /REPLACE/.test(identity.publisherDisplayName)) {
    problems.push('publisherDisplayName  (Product identity > Package/Properties/PublisherDisplayName)')
  }
  if (problems.length > 0) {
    fail(
      'store/identity.json still has placeholder values. Reserve the app name in Partner Center, then\n' +
        'paste these from Product management > Product identity:\n  - ' +
        problems.join('\n  - ') +
        '\n\nSee store/SUBMISSION.md. To only check the packaging pipeline, run: npm run dist:store -- --smoke'
    )
  }
}

// Resolve each CLI through its (always exported) package.json; deep paths are not exported.
const packageDir = (name) => path.dirname(require.resolve(`${name}/package.json`))

const node = process.execPath
run('Generate icons and Store tile art', node, [path.join(root, 'scripts', 'generate-icons.mjs')])
run('Write the third-party licence notices', node, [path.join(root, 'scripts', 'generate-notices.mjs')])
run('Build the app bundles', node, [
  path.join(packageDir('electron-vite'), 'bin', 'electron-vite.js'),
  'build'
])
run('Package the .appx', node, [
  path.join(packageDir('electron-builder'), 'cli.js'),
  '--win',
  'appx',
  '--x64',
  `-c.appx.identityName=${identity.identityName}`,
  `-c.appx.publisher=${identity.publisher}`,
  `-c.appx.publisherDisplayName=${identity.publisherDisplayName}`
])

const dist = path.join(root, 'dist')
const packages = fs.existsSync(dist) ? fs.readdirSync(dist).filter((name) => name.endsWith('.appx')) : []

if (smoke) {
  // A throwaway-identity package must never be mistaken for the real one: report, then delete it.
  for (const name of packages) {
    const file = path.join(dist, name)
    const mb = (fs.statSync(file).size / 1024 / 1024).toFixed(0)
    fs.rmSync(file)
    console.log(`\nSmoke build OK: ${name} (${mb} MB) built and removed. Not uploadable by design.`)
  }
  if (packages.length === 0) fail('Smoke build finished but produced no .appx.')
} else {
  console.log(
    packages.length
      ? `\nDone. Upload this to Partner Center:\n  ${packages.map((name) => path.join('dist', name)).join('\n  ')}\n`
      : '\nBuild finished but no .appx was found in dist/.'
  )
}
