// Demo data for the Gantry marketing screenshots.
//
// Names and folders are invented on purpose, so nothing about the author's real machine
// ends up on a public website. The shapes follow src/shared/types.ts, and the wording of
// every status, error and system log line follows src/main (process-manager.ts, toolchain.ts).
// The real app drops blank log lines, so none appear here.
'use strict'

const SEC = 1000
const MIN = 60 * SEC
const DAY = 24 * 60 * MIN

function buildDemo(scenario) {
  const now = Date.now()
  const iso = (msAgo) => new Date(now - msAgo).toISOString()

  const project = (id, name, folder, packageManager, port) => ({
    id,
    name,
    path: `C:\\dev\\${folder}`,
    packageManager,
    script: 'dev',
    command: `${packageManager} run dev`,
    port,
    url: `http://localhost:${port}`,
    autoOpen: true,
    createdAt: iso(20 * DAY),
    updatedAt: iso(DAY),
    lastRunAt: iso(MIN),
    runCount: 12
  })

  let projects = [
    project('p1', 'Storefront', 'storefront', 'npm', 3000),
    project('p2', 'Dashboard', 'dashboard', 'pnpm', 5173),
    project('p3', 'Docs Site', 'docs-site', 'npm', 4321),
    project('p4', 'Orders API', 'orders-api', 'npm', 4000)
  ]

  const runtime = (projectId, status, extra = {}) => ({
    projectId,
    status,
    alive: status === 'running' || status === 'starting' || status === 'stopping',
    pid: status === 'running' || status === 'starting' ? 5280 : null,
    startedAt: null,
    readyAt: null,
    error: null,
    adopted: false,
    ...extra
  })
  const running = (id, up) => runtime(id, 'running', { startedAt: now - up, readyAt: now - up + 1700 })
  const starting = (id, ago) => runtime(id, 'starting', { startedAt: now - ago })
  const stopped = (id) => runtime(id, 'stopped')
  const failed = (id, error) => runtime(id, 'error', { startedAt: now - 2 * MIN, error })

  const mixed = [
    running('p1', 12 * MIN + 8 * SEC),
    starting('p2', 7 * SEC),
    stopped('p3'),
    failed('p4', 'Server exited with code 1.')
  ]

  const scenarios = {
    mixed,
    'all-live': [
      running('p1', 64 * MIN),
      running('p2', 12 * MIN),
      running('p3', 3 * MIN + 20 * SEC),
      running('p4', 48 * SEC)
    ],
    starting: [stopped('p1'), starting('p2', 4 * SEC), stopped('p3'), stopped('p4')],
    idle: [stopped('p1'), stopped('p2'), stopped('p3'), stopped('p4')],
    // One project, one click: the website's "Press play" replay uses these two with "idle".
    'dashboard-starting': [stopped('p1'), starting('p2', 1 * SEC), stopped('p3'), stopped('p4')],
    'dashboard-live': [stopped('p1'), running('p2', 2 * SEC), stopped('p3'), stopped('p4')],
    'node-missing': [
      failed('p1', 'npm was not found. Install Node.js, then restart Gantry.'),
      stopped('p3')
    ],
    empty: []
  }

  const runtimes = scenarios[scenario] ?? mixed
  if (scenario === 'empty') projects = []
  if (scenario === 'node-missing') {
    projects = projects.filter((item) => item.id === 'p1' || item.id === 'p3')
  }

  let seq = 0
  const log = (stream, text, ago) => {
    seq += 1
    return { seq, ts: now - ago, stream, text }
  }
  const sys = (text, ago) => log('system', text, ago)
  const out = (text, ago) => log('output', text, ago)

  const logs = {
    p1: [
      sys('npm run dev', 12 * MIN),
      sys('Started npm run dev', 12 * MIN),
      out('> storefront@0.1.0 dev', 12 * MIN),
      out('> next dev', 12 * MIN),
      out('  ▲ Next.js 16.1.0', 12 * MIN),
      out('  - Local:        http://localhost:3000', 12 * MIN),
      out('  - Environments: .env.local', 12 * MIN),
      out(' ✓ Ready in 1.4s', 12 * MIN),
      sys('Ready on http://localhost:3000 (1.7s)', 12 * MIN),
      out(' GET / 200 in 184ms', 11 * MIN),
      out(' GET /products 200 in 42ms', 10 * MIN),
      out(' GET /api/cart 200 in 19ms', 8 * MIN),
      out(' POST /api/cart 201 in 31ms', 6 * MIN),
      out(' GET /checkout 200 in 96ms', 3 * MIN),
      out(' GET /api/cart 200 in 27ms', 48 * SEC)
    ],
    p2: [
      sys('pnpm run dev', 7 * SEC),
      sys('Started pnpm run dev', 7 * SEC),
      out('> dashboard@0.0.1 dev', 6 * SEC),
      out('> vite', 6 * SEC)
    ],
    p3: [
      sys('npm run dev', 26 * MIN),
      sys('Started npm run dev', 26 * MIN),
      out('> docs-site@0.0.1 dev', 26 * MIN),
      out('> astro dev', 26 * MIN),
      sys('Stopped', 18 * MIN)
    ],
    p4: [
      sys('npm run dev', 2 * MIN),
      sys('Started npm run dev', 2 * MIN),
      out('> orders-api@1.2.0 dev', 2 * MIN),
      out('> node server.js', 2 * MIN),
      out('Error: Missing environment variable DATABASE_URL', 2 * MIN),
      out('    at loadConfig (C:\\dev\\orders-api\\config.js:14:11)', 2 * MIN),
      out('    at Object.<anonymous> (C:\\dev\\orders-api\\server.js:6:16)', 2 * MIN),
      out('Node.js v22.20.0', 2 * MIN),
      sys('Server exited with code 1.', 2 * MIN)
    ]
  }

  // What the "Browse" button returns on the Add screen (shape follows src/main/detect.ts).
  const picked = {
    ok: true,
    folder: 'C:\\dev\\checkout-web',
    error: null,
    name: 'checkout-web',
    packageName: 'checkout-web',
    packageManager: 'pnpm',
    scripts: { dev: 'vite', build: 'vite build', preview: 'vite preview' },
    script: 'dev',
    command: 'pnpm run dev',
    port: 5174,
    portSource: 'vite.config.ts',
    url: 'http://localhost:5174',
    framework: 'Vite',
    warnings: []
  }

  // What re-detection returns on the Edit screen for Storefront.
  const storefront = {
    ok: true,
    folder: 'C:\\dev\\storefront',
    error: null,
    name: 'storefront',
    packageName: 'storefront',
    packageManager: 'npm',
    scripts: { dev: 'next dev', build: 'next build', start: 'next start' },
    script: 'dev',
    command: 'npm run dev',
    port: 3000,
    portSource: 'Next.js default',
    url: 'http://localhost:3000',
    framework: 'Next.js',
    warnings: []
  }

  return { projects, runtimes, logs, picked, storefront }
}

module.exports = { buildDemo }
