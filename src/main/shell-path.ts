import { spawn } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

/*
 * An app opened from Finder, the Dock or a login item does not get the PATH a terminal has: macOS
 * hands it /usr/bin:/bin:/usr/sbin:/sbin. Homebrew, nvm, fnm, Volta and bun all install outside
 * those folders, so without this step every `npm run dev` would fail with "command not found" and
 * the Add screen would warn that npm is missing. The fix is the one terminals rely on: ask the
 * user's login shell which PATH it sets up, and use that.
 *
 * Windows apps inherit the user's PATH from Explorer, so none of this runs there.
 */

export const SHELL_ENV_MARKER = '__GANTRY_SHELL_ENV__'
const MARKER = SHELL_ENV_MARKER

/** Reads PATH from `env` output printed between two markers, ignoring whatever rc files print around it. */
export function parseEnvPath(output: string): string | null {
  const start = output.indexOf(MARKER)
  if (start < 0) return null
  const end = output.indexOf(MARKER, start + MARKER.length)
  if (end < 0) return null
  for (const line of output.slice(start + MARKER.length, end).split('\n')) {
    if (line.startsWith('PATH=')) {
      const value = line.slice('PATH='.length).trim()
      return value || null
    }
  }
  return null
}

/** Joins colon-separated PATH lists, keeping the first occurrence of each folder in order. */
export function mergePathLists(...lists: Array<string | null | undefined>): string {
  const seen = new Set<string>()
  const merged: string[] = []
  for (const list of lists) {
    if (!list) continue
    for (const raw of list.split(':')) {
      const dir = raw.trim()
      if (!dir || seen.has(dir)) continue
      seen.add(dir)
      merged.push(dir)
    }
  }
  return merged.join(':')
}

/** Where Node.js tools usually live on a Mac, for when the shell cannot be asked. */
export function wellKnownBinDirs(home: string, platform: NodeJS.Platform): string[] {
  const dirs = [
    path.posix.join(home, '.volta', 'bin'),
    path.posix.join(home, '.bun', 'bin'),
    path.posix.join(home, '.local', 'bin'),
    '/usr/local/bin'
  ]
  if (platform === 'darwin') {
    // Homebrew on Apple silicon, and pnpm's standalone installer.
    dirs.unshift('/opt/homebrew/bin')
    dirs.push(path.posix.join(home, 'Library', 'pnpm'))
  }
  return dirs
}

export interface ShellPathOptions {
  shell?: string
  env?: NodeJS.ProcessEnv
  timeoutMs?: number
}

/** Runs the user's login shell once and returns the PATH it ends up with, or null if it cannot tell. */
export function readLoginShellPath(options: ShellPathOptions = {}): Promise<string | null> {
  const env = options.env ?? process.env
  const shell = options.shell ?? env.SHELL ?? '/bin/zsh'
  const timeoutMs = options.timeoutMs ?? 4000
  // -l runs ~/.zprofile or ~/.bash_profile (where Homebrew's shellenv usually goes) and -i runs
  // ~/.zshrc or ~/.bashrc (where nvm and fnm hook in). /usr/bin/env sidesteps any `env` alias.
  const script = `printf '%s\\n' '${MARKER}'; /usr/bin/env; printf '%s\\n' '${MARKER}'`

  return new Promise((resolve) => {
    let output = ''
    let settled = false
    let timer: NodeJS.Timeout | null = null
    const finish = (value: string | null): void => {
      if (settled) return
      settled = true
      if (timer) clearTimeout(timer)
      resolve(value)
    }

    let child: ReturnType<typeof spawn>
    try {
      child = spawn(shell, ['-ilc', script], {
        stdio: ['ignore', 'pipe', 'ignore'],
        // oh-my-zsh would otherwise stop to ask about updating.
        env: { ...env, DISABLE_AUTO_UPDATE: 'true' }
      })
    } catch {
      finish(null)
      return
    }

    // A slow or interactive rc file must not hold up the panel: give up and use the fallbacks.
    timer = setTimeout(() => {
      try {
        child.kill('SIGKILL')
      } catch {
        // already gone
      }
      finish(parseEnvPath(output))
    }, timeoutMs)

    child.stdout?.setEncoding('utf8')
    child.stdout?.on('data', (chunk: string) => {
      if (output.length < 1_000_000) output += chunk
    })
    child.once('error', () => finish(null))
    child.once('close', () => finish(parseEnvPath(output)))
  })
}

export interface DesktopPathOptions {
  platform?: NodeJS.Platform
  currentPath?: string
  home?: string
  readShellPath?: () => Promise<string | null>
  isDirectory?: (dir: string) => boolean
}

function directoryExists(dir: string): boolean {
  try {
    return fs.statSync(dir).isDirectory()
  } catch {
    return false
  }
}

/**
 * The PATH Gantry should run servers with: the login shell's own order first, then whatever the app
 * was started with, then the usual tool folders that exist. On Windows it is the current PATH as is.
 */
export async function resolveDesktopPath(options: DesktopPathOptions = {}): Promise<string> {
  const platform = options.platform ?? process.platform
  const currentPath = options.currentPath ?? process.env.PATH ?? ''
  if (platform === 'win32') return currentPath

  const home = options.home ?? os.homedir()
  const readShellPath = options.readShellPath ?? (() => readLoginShellPath())
  const isDirectory = options.isDirectory ?? directoryExists

  const shellPath = await readShellPath().catch(() => null)
  const extras = wellKnownBinDirs(home, platform).filter(isDirectory)
  return mergePathLists(shellPath, currentPath, extras.join(':'))
}

/** Applies resolveDesktopPath to this process, so spawned servers and tool lookups both see it. */
export async function adoptDesktopPath(): Promise<void> {
  if (process.platform === 'win32') return
  try {
    process.env.PATH = await resolveDesktopPath()
  } catch {
    // Keep the PATH the app started with; a missing tool is then reported plainly on start.
  }
}
