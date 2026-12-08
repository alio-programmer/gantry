import { promises as fs } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import {
  composeCommand,
  detectFramework,
  detectPackageManager,
  detectPortFromConfig,
  detectPortFromEnvFile,
  detectPortFromScript,
  detectProject,
  pickScript
} from '../src/main/detect'

const created: string[] = []

async function fixture(files: Record<string, string>): Promise<string> {
  const folder = await fs.mkdtemp(path.join(os.tmpdir(), 'starter-detect-'))
  created.push(folder)
  for (const [name, contents] of Object.entries(files)) {
    const target = path.join(folder, name)
    await fs.mkdir(path.dirname(target), { recursive: true })
    await fs.writeFile(target, contents, 'utf8')
  }
  return folder
}

afterEach(async () => {
  await Promise.all(created.splice(0).map((folder) => fs.rm(folder, { recursive: true, force: true })))
})

describe('port detection helpers', () => {
  it('reads an explicit port flag from a script', () => {
    expect(detectPortFromScript('next dev -p 4100')).toBe(4100)
    expect(detectPortFromScript('vite --port=5199')).toBe(5199)
    expect(detectPortFromScript('next dev')).toBeNull()
  })

  it('reads PORT from an env file', () => {
    expect(detectPortFromEnvFile('PORT=4000\n')).toBe(4000)
    expect(detectPortFromEnvFile('PORT="4001"\n')).toBe(4001)
    expect(detectPortFromEnvFile('HOST=0.0.0.0\n')).toBeNull()
  })

  it('reads a port from vite server config', () => {
    const config = `export default { server: { host: true, port: 5174 } }`
    expect(detectPortFromConfig(config, 'vite')).toBe(5174)
    expect(detectPortFromConfig('export default { plugins: [] }', 'vite')).toBeNull()
  })

  it('composes package-manager commands', () => {
    expect(composeCommand('npm', 'dev')).toBe('npm run dev')
    expect(composeCommand('pnpm', 'dev')).toBe('pnpm run dev')
  })

  it('picks the expected script', () => {
    expect(pickScript({ dev: 'vite', start: 'node .' })).toBe('dev')
    expect(pickScript({ start: 'node .', serve: 'serve .' })).toBe('start')
    expect(pickScript({ build: 'tsc' })).toBe('build')
    expect(pickScript({ build: 'tsc' }, 'build')).toBe('build')
  })

  it('recognises frameworks from dependencies', () => {
    expect(detectFramework({ dependencies: { next: '16' } })?.name).toBe('Next.js')
    expect(detectFramework({ devDependencies: { vite: '7' } })?.port).toBe(5173)
    expect(detectFramework({ dependencies: { express: '5' } })?.port).toBeNull()
  })
})

describe('detectProject', () => {
  it('detects a Next.js project and an explicit port', async () => {
    const folder = await fixture({
      'package.json': JSON.stringify({
        name: 'bug-board',
        scripts: { dev: 'next dev -p 4100' },
        dependencies: { next: '16.4.6' }
      }),
      'package-lock.json': '{}'
    })
    const result = await detectProject(folder)
    expect(result.ok).toBe(true)
    expect(result.framework).toBe('Next.js')
    expect(result.packageManager).toBe('npm')
    expect(result.script).toBe('dev')
    expect(result.port).toBe(4100)
    expect(result.portSource).toBe('script flag')
    expect(result.command).toBe('npm run dev')
    expect(result.url).toBe('http://localhost:4100')
  })

  it('prefers a config-file port over a framework default for Vite', async () => {
    const folder = await fixture({
      'package.json': JSON.stringify({
        name: 'portfolio',
        scripts: { dev: 'vite' },
        devDependencies: { vite: '7' }
      }),
      'pnpm-lock.yaml': '',
      'vite.config.ts': 'export default { server: { port: 5199 } }'
    })
    const result = await detectProject(folder)
    expect(result.packageManager).toBe('pnpm')
    expect(result.port).toBe(5199)
    expect(result.portSource).toBe('vite.config.ts')
  })

  it('warns when an env PORT is ignored by Vite', async () => {
    const folder = await fixture({
      'package.json': JSON.stringify({
        name: 'notes',
        scripts: { dev: 'vite' },
        devDependencies: { vite: '7' }
      }),
      '.env.local': 'PORT=4000\n'
    })
    const result = await detectProject(folder)
    expect(result.port).toBe(5173)
    expect(result.warnings.some((warning) => warning.includes('PORT=4000'))).toBe(true)
  })

  it('reads PORT from .env for a Next.js project', async () => {
    const folder = await fixture({
      'package.json': JSON.stringify({
        name: 'docs',
        scripts: { dev: 'next dev' },
        dependencies: { next: '16' }
      }),
      '.env': 'PORT=4300\n'
    })
    const result = await detectProject(folder)
    expect(result.port).toBe(4300)
    expect(result.portSource).toBe('.env')
  })

  it('returns a useful error when package.json is missing', async () => {
    const folder = await fixture({ 'README.md': '# No package' })
    const result = await detectProject(folder)
    expect(result.ok).toBe(false)
    expect(result.error).toMatch(/package\.json/i)
  })

  it('warns about a multi-process script without a port', async () => {
    const folder = await fixture({
      'package.json': JSON.stringify({
        name: 'notes-app',
        scripts: { dev: 'concurrently "npm run dev --prefix backend" "npm run dev --prefix frontend"' }
      })
    })
    const result = await detectProject(folder)
    expect(result.ok).toBe(true)
    expect(result.port).toBeNull()
    expect(result.warnings.some((warning) => warning.includes('more than one process'))).toBe(true)
  })
})

describe('detectProject tool check', () => {
  const manifest = JSON.stringify({
    name: 'tool-check',
    scripts: { dev: 'vite' },
    devDependencies: { vite: '7' }
  })

  it('warns when the detected package manager is not installed', async () => {
    const folder = await fixture({ 'package.json': manifest, 'pnpm-lock.yaml': '' })
    const result = await detectProject(folder, null, { findTool: () => null })
    expect(result.ok).toBe(true)
    expect(result.warnings.some((warning) => warning.startsWith('pnpm was not found'))).toBe(true)
  })

  it('stays quiet when the package manager is installed', async () => {
    const folder = await fixture({ 'package.json': manifest, 'pnpm-lock.yaml': '' })
    const result = await detectProject(folder, null, { findTool: () => 'C:\\tools\\pnpm.cmd' })
    expect(result.warnings.some((warning) => warning.includes('was not found'))).toBe(false)
  })

  it('looks in the project folder too, which the Windows shell searches first', async () => {
    const folder = await fixture({ 'package.json': manifest })
    const asked: Array<[string, string]> = []
    const result = await detectProject(folder, null, {
      findTool: (name, cwd) => {
        asked.push([name, cwd])
        return null
      }
    })
    expect(asked).toEqual([['npm', result.folder]])
  })

  it('does not warn about a tool when there is no script to run with it', async () => {
    const folder = await fixture({ 'package.json': JSON.stringify({ name: 'no-scripts' }) })
    const result = await detectProject(folder, null, { findTool: () => null })
    expect(result.warnings.some((warning) => warning.includes('was not found'))).toBe(false)
  })
})
