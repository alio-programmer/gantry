import fs from 'node:fs'
import path from 'node:path'

/**
 * The commands Gantry can name with confidence: the package managers it detects, plus node.
 * Anything else a launch command starts with (python, docker, a shell built-in) is left to the shell.
 */
const CHECKED_TOOLS = ['node', 'npm', 'npx', 'pnpm', 'yarn', 'bun'] as const

export type CheckedTool = (typeof CHECKED_TOOLS)[number]

/** Looks a command up the way the shell will. Returns the file it found, or null. */
export type ToolFinder = (name: string, cwd: string) => string | null

const DEFAULT_PATHEXT = '.COM;.EXE;.BAT;.CMD'
const EXECUTABLE_EXTENSION = /\.(?:com|exe|bat|cmd)$/i

export interface FindOptions {
  env?: NodeJS.ProcessEnv
  platform?: NodeJS.Platform
  /** Windows looks in the working directory before PATH, so a project can ship its own tool. */
  cwd?: string
}

/** Environment variable names are case-insensitive on Windows, and a copied env object loses that. */
function readEnv(env: NodeJS.ProcessEnv, name: string): string | undefined {
  const wanted = name.toLowerCase()
  for (const key of Object.keys(env)) {
    if (key.toLowerCase() === wanted) return env[key]
  }
  return undefined
}

function isPresent(file: string): boolean {
  try {
    return fs.statSync(file).isFile()
  } catch (error) {
    // Only a clean "no such file" counts as missing. An unreadable entry (an app-execution alias, a
    // locked folder) may still run, and wrongly reporting a working tool as missing is worse than
    // letting the shell report the real failure.
    const code = (error as NodeJS.ErrnoException).code
    return code !== 'ENOENT' && code !== 'ENOTDIR'
  }
}

export function findOnPath(name: string, options: FindOptions = {}): string | null {
  const env = options.env ?? process.env
  const windows = (options.platform ?? process.platform) === 'win32'
  const directories = (readEnv(env, 'PATH') ?? '')
    .split(windows ? ';' : ':')
    .map((directory) => directory.trim().replace(/^"(.*)"$/, '$1'))
    .filter(Boolean)
  if (windows && options.cwd) directories.unshift(options.cwd)

  // The Windows shell only runs files that carry a PATHEXT extension, so a bare `npm` shell script
  // sitting next to `npm.cmd` must not count as the tool.
  const extensions = windows
    ? (readEnv(env, 'PATHEXT') ?? DEFAULT_PATHEXT)
        .split(';')
        .map((extension) => extension.trim())
        .filter(Boolean)
    : ['']
  const alreadyHasExtension =
    windows && extensions.some((extension) => name.toLowerCase().endsWith(extension.toLowerCase()))
  const candidates = alreadyHasExtension ? [''] : extensions

  for (const directory of directories) {
    for (const extension of candidates) {
      const file = path.join(directory, name + extension)
      if (isPresent(file)) return file
    }
  }
  return null
}

export const defaultToolFinder: ToolFinder = (name, cwd) => findOnPath(name, { cwd })

/** The program a launch command starts with, when it is a bare name the shell would look up on PATH. */
export function leadingCommand(command: string): string | null {
  const trimmed = command.trim()
  if (!trimmed) return null
  let token: string
  if (trimmed.startsWith('"')) {
    const end = trimmed.indexOf('"', 1)
    if (end < 0) return null
    token = trimmed.slice(1, end)
  } else {
    token = trimmed.split(/\s+/)[0] ?? ''
  }
  // An explicit location (C:\tools\node.exe, .\node_modules\.bin\vite) is not a PATH lookup.
  if (!token || /[\\/:]/.test(token)) return null
  return token
}

/** The checked tool a launch command starts with, or null when it starts with anything else. */
export function checkedToolOf(command: string): CheckedTool | null {
  const name = leadingCommand(command)
  if (!name) return null
  const base = name.toLowerCase().replace(EXECUTABLE_EXTENSION, '')
  return (CHECKED_TOOLS as readonly string[]).includes(base) ? (base as CheckedTool) : null
}

function installTarget(tool: CheckedTool): string {
  return tool === 'node' || tool === 'npm' || tool === 'npx' ? 'Node.js' : tool
}

export interface MissingToolNotice {
  tool: CheckedTool
  /** One short line for the project row, which clamps at two lines. */
  summary: string
  /** The longer explanation for the log view. */
  details: string[]
}

/** What the user calls their computer, in the platform's own words. */
function thisMachine(platform: NodeJS.Platform): string {
  return platform === 'darwin' ? 'this Mac' : 'this PC'
}

export function missingToolNotice(
  tool: CheckedTool,
  platform: NodeJS.Platform = process.platform
): MissingToolNotice {
  const mac = platform === 'darwin'
  const details = [`Could not start: ${tool} was not found on ${thisMachine(platform)}'s PATH.`]
  if (tool === 'node' || tool === 'npm' || tool === 'npx') {
    details.push("Gantry runs your project's own scripts, so Node.js (which includes npm) must be installed.")
  } else if (tool === 'bun') {
    details.push("Gantry runs your project's own scripts, so bun must be installed.")
  } else {
    details.push(
      `Gantry runs your project's own scripts, so ${tool} must be installed, and it needs Node.js too.`
    )
  }
  details.push(
    mac
      ? 'After installing, quit Gantry from its menu bar icon and open it again. Gantry reads PATH from your login shell, so a tool that works in a new Terminal window works here too.'
      : 'After installing, quit Gantry from its tray menu and open it again. If it still cannot find it, sign out of Windows and back in.'
  )
  if (tool !== 'bun') {
    details.push(
      mac
        ? "Using nvm, fnm or Volta? Load it from ~/.zprofile or ~/.zshrc, not only from one terminal app's own settings."
        : 'Using nvm, fnm or Volta? Put its Node folder on your Windows PATH, not only in a terminal profile.'
    )
  }
  return {
    tool,
    summary: `${tool} was not found. Install ${installTarget(tool)}, then restart Gantry.`,
    details
  }
}

/** The heads-up shown when a project is added, before the first start fails. */
export function missingToolWarning(
  tool: CheckedTool,
  platform: NodeJS.Platform = process.platform
): string {
  return `${tool} was not found on ${thisMachine(platform)}'s PATH. Install ${installTarget(tool)} before starting this project.`
}
