import { promises as fs } from 'node:fs'
import path from 'node:path'
import type { DetectionResult, PackageManager } from '@shared/types'
import { defaultToolFinder, missingToolWarning, type ToolFinder } from './toolchain'

const PACKAGE_MANAGERS: Array<{ file: string; manager: PackageManager }> = [
  { file: 'pnpm-lock.yaml', manager: 'pnpm' },
  { file: 'yarn.lock', manager: 'yarn' },
  { file: 'bun.lockb', manager: 'bun' },
  { file: 'bun.lock', manager: 'bun' },
  { file: 'package-lock.json', manager: 'npm' }
]

const SCRIPT_PREFERENCE = ['dev', 'start', 'serve', 'develop', 'dev:client', 'dev:server']

const GENERIC_FOLDER_NAMES = new Set([
  'app',
  'api',
  'backend',
  'client',
  'frontend',
  'front-end',
  'server',
  'web'
])

interface FrameworkInfo {
  name: string
  port: number | null
  honorsEnvPort: boolean
}

const FRAMEWORKS: Array<{ packages: string[]; info: FrameworkInfo }> = [
  { packages: ['next'], info: { name: 'Next.js', port: 3000, honorsEnvPort: true } },
  { packages: ['nuxt', 'nuxt3'], info: { name: 'Nuxt', port: 3000, honorsEnvPort: true } },
  {
    packages: ['@sveltejs/kit'],
    info: { name: 'SvelteKit', port: 5173, honorsEnvPort: false }
  },
  { packages: ['astro'], info: { name: 'Astro', port: 4321, honorsEnvPort: false } },
  { packages: ['@remix-run/dev'], info: { name: 'Remix', port: 5173, honorsEnvPort: false } },
  { packages: ['vite'], info: { name: 'Vite', port: 5173, honorsEnvPort: false } },
  {
    packages: ['react-scripts'],
    info: { name: 'Create React App', port: 3000, honorsEnvPort: true }
  },
  { packages: ['@angular/core'], info: { name: 'Angular', port: 4200, honorsEnvPort: false } },
  { packages: ['gatsby'], info: { name: 'Gatsby', port: 8000, honorsEnvPort: true } },
  { packages: ['@nestjs/core'], info: { name: 'NestJS', port: 3000, honorsEnvPort: true } },
  { packages: ['express', 'fastify'], info: { name: 'Node server', port: null, honorsEnvPort: true } }
]

const VITE_CONFIG_FILES = [
  'vite.config.ts',
  'vite.config.js',
  'vite.config.mjs',
  'vite.config.mts',
  'vite.config.cts'
]

const ASTRO_CONFIG_FILES = ['astro.config.ts', 'astro.config.js', 'astro.config.mjs', 'astro.config.mts']
const NUXT_CONFIG_FILES = ['nuxt.config.ts', 'nuxt.config.js', 'nuxt.config.mjs', 'nuxt.config.mts']

const ENV_FILES = ['.env.development.local', '.env.local', '.env.development', '.env']

interface PackageJson {
  name?: string
  scripts?: Record<string, string>
  dependencies?: Record<string, string>
  devDependencies?: Record<string, string>
}

async function fileExists(filePath: string): Promise<boolean> {
  try {
    await fs.access(filePath)
    return true
  } catch {
    return false
  }
}

async function readOptional(filePath: string): Promise<string | null> {
  try {
    return await fs.readFile(filePath, 'utf8')
  } catch {
    return null
  }
}

export async function detectPackageManager(folder: string): Promise<PackageManager> {
  for (const candidate of PACKAGE_MANAGERS) {
    if (await fileExists(path.join(folder, candidate.file))) return candidate.manager
  }
  return 'npm'
}

export function pickScript(
  scripts: Record<string, string>,
  preferredScript?: string | null
): string | null {
  if (preferredScript && typeof scripts[preferredScript] === 'string') return preferredScript
  for (const candidate of SCRIPT_PREFERENCE) {
    if (typeof scripts[candidate] === 'string') return candidate
  }
  const first = Object.keys(scripts).find((name) => !/^(pre|post)/i.test(name))
  return first ?? null
}

export function composeCommand(packageManager: PackageManager, script: string): string {
  return `${packageManager} run ${script}`
}

export function detectPortFromScript(script: string): number | null {
  const match = script.match(/(?:^|\s)(?:--port|-p)(?:=|\s+)(\d{2,5})(?=\s|$)/)
  if (!match) return null
  const port = Number(match[1])
  return isValidPort(port) ? port : null
}

export function detectPortFromEnvFile(text: string): number | null {
  const match = text.match(/^\s*PORT\s*=\s*["']?(\d{2,5})["']?\s*$/m)
  if (!match) return null
  const port = Number(match[1])
  return isValidPort(port) ? port : null
}

export function detectPortFromConfig(text: string, kind: 'vite' | 'nuxt'): number | null {
  if (kind === 'vite') {
    const server = text.match(/server\s*:\s*\{([\s\S]{0,600}?)\}/)
    const scope = server?.[1] ?? text
    const match = scope.match(/\bport\s*:\s*(\d{2,5})\b/)
    if (match) {
      const port = Number(match[1])
      if (isValidPort(port)) return port
    }
    return null
  }
  const devServer = text.match(/devServer\s*:\s*\{([\s\S]{0,600}?)\}/)
  const scope = devServer?.[1] ?? text
  const match = scope.match(/\bport\s*:\s*(\d{2,5})\b/)
  if (match) {
    const port = Number(match[1])
    if (isValidPort(port)) return port
  }
  return null
}

export function detectFramework(packageJson: PackageJson): FrameworkInfo | null {
  const deps = {
    ...(packageJson.dependencies ?? {}),
    ...(packageJson.devDependencies ?? {})
  }
  for (const framework of FRAMEWORKS) {
    if (framework.packages.some((name) => deps[name])) return framework.info
  }
  return null
}

export function humanizeProjectName(value: string): string {
  return value
    .replace(/^@[^/]+\//, '')
    .replace(/[-_]+/g, ' ')
    .replace(/\b\w/g, (character) => character.toUpperCase())
    .trim()
}

function isValidPort(port: number): boolean {
  return Number.isInteger(port) && port > 0 && port <= 65535
}

async function readEnvPort(folder: string): Promise<{ port: number | null; file: string | null }> {
  for (const file of ENV_FILES) {
    const contents = await readOptional(path.join(folder, file))
    if (contents == null) continue
    const port = detectPortFromEnvFile(contents)
    if (port) return { port, file }
  }
  return { port: null, file: null }
}

async function readConfigPort(
  folder: string,
  framework: FrameworkInfo | null
): Promise<{ port: number | null; file: string | null }> {
  const candidates: Array<{ files: string[]; kind: 'vite' | 'nuxt' }> = [
    { files: VITE_CONFIG_FILES, kind: 'vite' }
  ]
  if (framework?.name === 'Astro') candidates.push({ files: ASTRO_CONFIG_FILES, kind: 'vite' })
  if (framework?.name === 'Nuxt') candidates.push({ files: NUXT_CONFIG_FILES, kind: 'nuxt' })

  for (const candidate of candidates) {
    for (const file of candidate.files) {
      const contents = await readOptional(path.join(folder, file))
      if (contents == null) continue
      const port = detectPortFromConfig(contents, candidate.kind)
      if (port) return { port, file }
    }
  }
  return { port: null, file: null }
}

function nameFromFolder(folder: string): string {
  return path.basename(folder)
}

function chooseName(folder: string, packageName?: string): string {
  const folderName = nameFromFolder(folder)
  if (GENERIC_FOLDER_NAMES.has(folderName.toLowerCase()) && packageName) {
    return humanizeProjectName(packageName)
  }
  return folderName || (packageName ? humanizeProjectName(packageName) : '')
}

export interface DetectOptions {
  /** Finds a command on PATH. Tests replace it so they never depend on what is installed. */
  findTool?: ToolFinder
}

export async function detectProject(
  rawFolder: string,
  preferredScript?: string | null,
  options: DetectOptions = {}
): Promise<DetectionResult> {
  const folder = path.normalize(rawFolder.trim())
  const base: DetectionResult = {
    ok: false,
    folder,
    error: null,
    name: null,
    packageName: null,
    packageManager: null,
    scripts: {},
    script: null,
    command: null,
    port: null,
    portSource: null,
    url: null,
    framework: null,
    warnings: []
  }

  if (!rawFolder.trim() || !path.isAbsolute(folder)) {
    return { ...base, error: 'Choose a project folder with the Browse button.' }
  }

  let stat
  try {
    stat = await fs.stat(folder)
  } catch {
    return { ...base, error: 'That folder could not be found.' }
  }
  if (!stat.isDirectory()) {
    return { ...base, error: 'That path is not a folder.' }
  }

  const packagePath = path.join(folder, 'package.json')
  const packageText = await readOptional(packagePath)
  if (packageText == null) {
    return { ...base, error: 'No package.json found in that folder.' }
  }

  let packageJson: PackageJson
  try {
    packageJson = JSON.parse(packageText) as PackageJson
  } catch {
    return { ...base, error: 'The package.json in that folder could not be parsed.' }
  }

  const scripts = Object.fromEntries(
    Object.entries(packageJson.scripts ?? {}).filter(
      (entry): entry is [string, string] =>
        typeof entry[1] === 'string' && entry[1].trim().length > 0
    )
  )
  const packageManager = await detectPackageManager(folder)
  const script = pickScript(scripts, preferredScript)
  const command = script ? composeCommand(packageManager, script) : null
  const frameworkInfo = detectFramework(packageJson)
  const warnings: string[] = []

  if (!script) {
    warnings.push('No dev or start script was found. Choose a script or use a custom command.')
  } else {
    // Tell the user now, while they are looking at this project, rather than on the first failed start.
    const findTool = options.findTool ?? defaultToolFinder
    if (!findTool(packageManager, folder)) warnings.push(missingToolWarning(packageManager))
  }

  let port: number | null = null
  let portSource: string | null = null

  if (script) {
    const flagPort = detectPortFromScript(scripts[script] ?? '')
    if (flagPort) {
      port = flagPort
      portSource = 'script flag'
    }
  }

  const configPort = port == null ? await readConfigPort(folder, frameworkInfo) : null
  if (configPort?.port) {
    port = configPort.port
    portSource = configPort.file
  }

  const envPort = port == null ? await readEnvPort(folder) : null
  if (envPort?.port) {
    const frameworkHonorsEnv = frameworkInfo?.honorsEnvPort ?? true
    if (frameworkHonorsEnv || !frameworkInfo?.port) {
      port = envPort.port
      portSource = envPort.file
    } else if (envPort.port !== frameworkInfo.port) {
      warnings.push(
        `${envPort.file} sets PORT=${envPort.port}, but ${frameworkInfo.name} doesn't read it. Confirm the port.`
      )
    }
  }

  if (port == null && frameworkInfo?.port) {
    port = frameworkInfo.port
    portSource = `${frameworkInfo.name} default`
  }

  if (port == null) {
    warnings.push('No port detected. Enter the port your dev server uses to enable readiness checks.')
  }

  if (script && /concurrently|npm-run-all|\brun-p\b|&/.test(scripts[script] ?? '')) {
    warnings.push('This script starts more than one process. Confirm which port the panel should watch.')
  }

  const result: DetectionResult = {
    ok: true,
    folder,
    error: null,
    name: chooseName(folder, packageJson.name),
    packageName: packageJson.name ?? null,
    packageManager,
    scripts,
    script,
    command,
    port,
    portSource,
    url: port ? `http://localhost:${port}` : '',
    framework: frameworkInfo?.name ?? null,
    warnings
  }

  if (result.name && result.name.length > 60) result.name = result.name.slice(0, 60).trim()
  return result
}
