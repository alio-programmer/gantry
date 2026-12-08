import { promises as fs } from 'node:fs'
import net from 'node:net'
import os from 'node:os'
import path from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { Project, Runtime, RuntimeRecord } from '../src/shared/types'
import { ProcessManager, isGroupAlive, isPortOpen, isProcessAlive } from '../src/main/process-manager'

const cleanups: Array<() => Promise<void>> = []

async function freePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const server = net.createServer()
    server.once('error', reject)
    server.listen(0, '127.0.0.1', () => {
      const address = server.address()
      if (!address || typeof address === 'string') {
        server.close()
        reject(new Error('Could not allocate a port.'))
        return
      }
      const port = address.port
      server.close(() => resolve(port))
    })
  })
}

function makeProject(folder: string, command: string): Project {
  return {
    id: 'test-project',
    name: 'Test server',
    path: folder,
    packageManager: 'npm',
    script: null,
    command,
    port: null,
    url: '',
    autoOpen: false,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    lastRunAt: null,
    runCount: 0
  }
}

// A server whose parent and child both ignore SIGTERM; the child holds the port.
const STUBBORN_SERVER = [
  "const { spawn } = require('node:child_process')",
  "const http = require('node:http')",
  "process.on('SIGTERM', () => {})",
  "if (process.argv[2] === 'child') {",
  "  http.createServer((_req, res) => res.end('ok')).listen(Number(process.argv[3]), '127.0.0.1')",
  '} else {',
  "  spawn(process.execPath, [__filename, 'child', process.argv[2]], { stdio: 'inherit' })",
  '}',
  'setInterval(() => {}, 1000)'
].join('\n')

async function waitFor(check: () => boolean, timeoutMs = 8000): Promise<void> {
  const deadline = Date.now() + timeoutMs
  while (!check()) {
    if (Date.now() > deadline) throw new Error('Timed out waiting for the condition.')
    await new Promise((resolve) => setTimeout(resolve, 50))
  }
}

afterEach(async () => {
  for (const cleanup of cleanups.splice(0)) {
    try {
      await cleanup()
    } catch {
      // ignore cleanup failures
    }
  }
})

describe('ProcessManager', () => {
  it('starts a server, reports ready, captures logs, and stops the tree', async () => {
    const folder = await fs.mkdtemp(path.join(os.tmpdir(), 'starter-process-'))
    const logDir = path.join(folder, 'logs')
    const port = await freePort()
    const saved: RuntimeRecord[] = []
    const removed: string[] = []

    cleanups.push(async () => {
      await new Promise((resolve) => setTimeout(resolve, 400))
      await fs.rm(folder, { recursive: true, force: true })
    })

    await fs.writeFile(
      path.join(folder, 'server.js'),
      [
        "const http = require('node:http')",
        'const port = Number(process.argv[2])',
        "const server = http.createServer((_req, res) => { res.writeHead(200); res.end('ok') })",
        "server.listen(port, '127.0.0.1', () => console.log('listening on ' + port))",
        'setInterval(() => {}, 1000)'
      ].join('\n'),
      'utf8'
    )
    await fs.writeFile(path.join(folder, 'package.json'), JSON.stringify({ name: 'fixture' }))

    const project: Project = {
      id: 'test-project',
      name: 'Test server',
      path: folder,
      packageManager: 'npm',
      script: null,
      command: `node server.js ${port}`,
      port,
      url: `http://localhost:${port}`,
      autoOpen: false,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      lastRunAt: null,
      runCount: 0
    }

    const manager = new ProcessManager({
      logDir,
      portPollMs: 100,
      logPollMs: 100,
      readyTimeoutMs: 15_000,
      store: {
        save: async (record) => {
          saved.push(record)
        },
        remove: async (projectId) => {
          removed.push(projectId)
        }
      }
    })

    const ready = new Promise<Runtime>((resolve, reject) => {
      const timeout = setTimeout(() => reject(new Error('Server did not become ready.')), 20_000)
      manager.on('runtime', (runtime: Runtime) => {
        if (runtime.projectId === project.id && runtime.status === 'running') {
          clearTimeout(timeout)
          resolve(runtime)
        }
      })
    })

    try {
      const started = await manager.start(project)
      expect(started.ok).toBe(true)

      const runtime = await ready
      expect(runtime.alive).toBe(true)
      expect(runtime.pid).toBeTypeOf('number')
      expect(saved.length).toBeGreaterThan(0)

      const response = await fetch(`http://127.0.0.1:${port}`)
      expect(response.status).toBe(200)
      expect(await response.text()).toBe('ok')

      await new Promise((resolve) => setTimeout(resolve, 350))
      const logs = await manager.logs(project.id)
      expect(logs.some((line) => line.text.includes('listening on'))).toBe(true)

      const stopped = await manager.stop(project.id)
      expect(stopped.ok).toBe(true)
      await new Promise((resolve) => setTimeout(resolve, 300))
      expect(isProcessAlive(runtime.pid as number)).toBe(false)
      expect(removed).toContain(project.id)

      const runtimeAfterStop = manager.getRuntime(project.id)
      expect(runtimeAfterStop.alive).toBe(false)
      expect(runtimeAfterStop.status).toBe('stopped')
    } finally {
      await manager.stopAll()
    }
  }, 30_000)

  it('explains a missing package manager instead of starting a doomed process', async () => {
    const folder = await fs.mkdtemp(path.join(os.tmpdir(), 'starter-missing-'))
    cleanups.push(async () => {
      await new Promise((resolve) => setTimeout(resolve, 400))
      await fs.rm(folder, { recursive: true, force: true })
    })

    const manager = new ProcessManager({ logDir: path.join(folder, 'logs'), findTool: () => null })
    const project = makeProject(folder, 'npm run dev')
    const states: string[] = []
    const failures: string[] = []
    manager.on('runtime', (runtime: Runtime) => states.push(runtime.status))
    manager.on('failed', (_project: Project, message: string) => failures.push(message))

    const result = await manager.start(project)

    expect(result).toMatchObject({ ok: false, code: 'TOOL_MISSING' })
    expect(result.error).toBe('npm was not found. Install Node.js, then restart Gantry.')
    expect(manager.getRuntime(project.id)).toMatchObject({
      status: 'error',
      alive: false,
      pid: null,
      error: result.error
    })
    // The row goes straight to the error state and never flashes "starting".
    expect(states).toEqual(['error'])
    expect(failures).toEqual([result.error])

    await new Promise((resolve) => setTimeout(resolve, 400))
    const logs = await manager.logs(project.id)
    expect(logs.map((line) => line.text)).toEqual(
      expect.arrayContaining([
        'npm run dev',
        expect.stringContaining('Node.js (which includes npm) must be installed'),
        result.error
      ])
    )
    expect(logs.every((line) => line.stream === 'system')).toBe(true)
  })

  it('starts normally on the next try once the tool can be found', async () => {
    const folder = await fs.mkdtemp(path.join(os.tmpdir(), 'starter-recover-'))
    cleanups.push(async () => {
      await new Promise((resolve) => setTimeout(resolve, 400))
      await fs.rm(folder, { recursive: true, force: true })
    })

    let installed = false
    const manager = new ProcessManager({
      logDir: path.join(folder, 'logs'),
      findTool: () => (installed ? 'C:\\tools\\node.exe' : null)
    })
    const project = makeProject(folder, 'node -e "process.exit(0)"')

    const first = await manager.start(project)
    expect(first).toMatchObject({ ok: false, code: 'TOOL_MISSING' })
    expect(manager.getRuntime(project.id).status).toBe('error')

    installed = true
    const second = await manager.start(project)
    expect(second.ok).toBe(true)
    await waitFor(() => manager.getRuntime(project.id).status === 'stopped')
    expect(manager.getRuntime(project.id)).toMatchObject({ alive: false, error: null })
  })

  // Windows stops the tree with taskkill /F, which no process can refuse. On macOS and Linux a
  // server can ignore SIGTERM, so Stop has to follow through with SIGKILL for the whole group.
  it.skipIf(process.platform === 'win32')(
    'kills a server that ignores SIGTERM, children included',
    async () => {
      const folder = await fs.mkdtemp(path.join(os.tmpdir(), 'starter-stubborn-'))
      cleanups.push(async () => {
        await new Promise((resolve) => setTimeout(resolve, 400))
        await fs.rm(folder, { recursive: true, force: true })
      })
      const port = await freePort()
      await fs.writeFile(path.join(folder, 'stubborn.js'), STUBBORN_SERVER, 'utf8')
      const project: Project = {
        ...makeProject(folder, `node stubborn.js ${port}`),
        port,
        url: `http://localhost:${port}`
      }
      const manager = new ProcessManager({
        logDir: path.join(folder, 'logs'),
        portPollMs: 100,
        logPollMs: 100,
        readyTimeoutMs: 15_000
      })

      try {
        expect((await manager.start(project)).ok).toBe(true)
        await waitFor(() => manager.getRuntime(project.id).status === 'running', 15_000)
        const pid = manager.getRuntime(project.id).pid as number

        const asked = Date.now()
        const stopped = await manager.stop(project.id)
        expect(stopped.ok).toBe(true)
        expect(Date.now() - asked).toBeLessThan(6_000)
        expect(isGroupAlive(pid)).toBe(false)
        expect(await isPortOpen(port)).toBe(false)
        expect(manager.getRuntime(project.id).status).toBe('stopped')
      } finally {
        await manager.stopAll()
      }
    },
    30_000
  )

  // Quitting gives stopAll 4 seconds. On macOS, stopping one server at a time, a second server that
  // ignores SIGTERM would still be waiting for its SIGKILL when Gantry exits, and would outlive it.
  // Windows (taskkill /F) runs the same path, so this checks it there too.
  it(
    'stops every server at once, so a stubborn one cannot hold up the rest',
    async () => {
      const stillRunning = process.platform === 'win32' ? isProcessAlive : isGroupAlive
      const folder = await fs.mkdtemp(path.join(os.tmpdir(), 'starter-stop-all-'))
      cleanups.push(async () => {
        await new Promise((resolve) => setTimeout(resolve, 400))
        await fs.rm(folder, { recursive: true, force: true })
      })
      await fs.writeFile(path.join(folder, 'stubborn.js'), STUBBORN_SERVER, 'utf8')
      const first = await freePort()
      let second = await freePort()
      while (second === first) second = await freePort()
      const projects: Project[] = [first, second].map((port, index) => ({
        ...makeProject(folder, `node stubborn.js ${port}`),
        id: `stubborn-${index}`,
        port,
        url: `http://localhost:${port}`
      }))
      const manager = new ProcessManager({
        logDir: path.join(folder, 'logs'),
        portPollMs: 100,
        logPollMs: 100,
        readyTimeoutMs: 15_000
      })

      try {
        for (const project of projects) expect((await manager.start(project)).ok).toBe(true)
        await waitFor(
          () => projects.every((project) => manager.getRuntime(project.id).status === 'running'),
          15_000
        )
        const pids = projects.map((project) => manager.getRuntime(project.id).pid as number)

        const asked = Date.now()
        const results = await manager.stopAll()
        // On macOS about 3 seconds for both; one after the other would take more than 6.
        expect(Date.now() - asked).toBeLessThan(5_000)
        expect(results).toEqual([{ ok: true }, { ok: true }])
        for (const pid of pids) expect(stillRunning(pid)).toBe(false)
        for (const port of [first, second]) expect(await isPortOpen(port)).toBe(false)
      } finally {
        await manager.stopAll()
      }
    },
    30_000
  )

  it('leaves a command it cannot name to the shell', async () => {
    const folder = await fs.mkdtemp(path.join(os.tmpdir(), 'starter-shell-'))
    cleanups.push(async () => {
      await new Promise((resolve) => setTimeout(resolve, 400))
      await fs.rm(folder, { recursive: true, force: true })
    })

    const findTool = vi.fn(() => null)
    const manager = new ProcessManager({ logDir: path.join(folder, 'logs'), findTool })
    const project = makeProject(folder, 'echo hello')

    const result = await manager.start(project)
    expect(result.ok).toBe(true)
    expect(findTool).not.toHaveBeenCalled()
    await waitFor(() => manager.getRuntime(project.id).status === 'stopped')
  })
})
