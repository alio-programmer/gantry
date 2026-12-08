import { promises as fs } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  SHELL_ENV_MARKER as MARK,
  mergePathLists,
  parseEnvPath,
  readLoginShellPath,
  resolveDesktopPath,
  wellKnownBinDirs
} from '../src/main/shell-path'

const created: string[] = []

afterEach(async () => {
  await Promise.all(created.splice(0).map((dir) => fs.rm(dir, { recursive: true, force: true })))
})

describe('parseEnvPath', () => {
  it('reads PATH between the markers and ignores what rc files print around them', () => {
    const output = [
      'Last login: Mon Dec  8 09:12:44 on ttys001',
      `oh-my-zsh says hello${MARK}`,
      'HOME=/Users/you',
      'MANPATH=/usr/share/man',
      'PATH=/Users/you/.nvm/versions/node/v22.12.0/bin:/opt/homebrew/bin:/usr/bin:/bin',
      'SHELL=/bin/zsh',
      MARK,
      'PATH=/not/this/one'
    ].join('\n')
    expect(parseEnvPath(output)).toBe('/Users/you/.nvm/versions/node/v22.12.0/bin:/opt/homebrew/bin:/usr/bin:/bin')
  })

  it('returns null without both markers or without a PATH line', () => {
    expect(parseEnvPath('PATH=/usr/bin')).toBeNull()
    expect(parseEnvPath(`${MARK}\nPATH=/usr/bin\n`)).toBeNull()
    expect(parseEnvPath(`${MARK}\nHOME=/Users/you\n${MARK}`)).toBeNull()
    expect(parseEnvPath(`${MARK}\nPATH=\n${MARK}`)).toBeNull()
  })
})

describe('mergePathLists', () => {
  it('keeps the first occurrence of each folder, in order, and drops empty entries', () => {
    expect(mergePathLists('/a:/b', null, '/usr/bin:/a::', undefined, '/c')).toBe('/a:/b:/usr/bin:/c')
  })
})

describe('wellKnownBinDirs', () => {
  it('puts Homebrew on Apple silicon first on a Mac, and skips it elsewhere', () => {
    const mac = wellKnownBinDirs('/Users/you', 'darwin')
    expect(mac[0]).toBe('/opt/homebrew/bin')
    expect(mac).toContain('/Users/you/.volta/bin')
    expect(mac).toContain('/usr/local/bin')
    expect(wellKnownBinDirs('/home/you', 'linux')).not.toContain('/opt/homebrew/bin')
  })
})

describe('resolveDesktopPath', () => {
  it('leaves Windows alone and never starts a shell there', async () => {
    const readShellPath = vi.fn(async () => '/opt/homebrew/bin')
    const result = await resolveDesktopPath({
      platform: 'win32',
      currentPath: 'C:\\Windows;C:\\Program Files\\nodejs',
      readShellPath
    })
    expect(result).toBe('C:\\Windows;C:\\Program Files\\nodejs')
    expect(readShellPath).not.toHaveBeenCalled()
  })

  it("puts the login shell's PATH first on a Mac, then the app's own, then known folders that exist", async () => {
    const result = await resolveDesktopPath({
      platform: 'darwin',
      home: '/Users/you',
      currentPath: '/usr/bin:/bin:/usr/sbin:/sbin',
      readShellPath: async () => '/Users/you/.nvm/versions/node/v22.12.0/bin:/usr/bin:/bin',
      isDirectory: (dir) => dir === '/opt/homebrew/bin' || dir === '/Users/you/.volta/bin'
    })
    expect(result).toBe(
      '/Users/you/.nvm/versions/node/v22.12.0/bin:/usr/bin:/bin:/usr/sbin:/sbin:/opt/homebrew/bin:/Users/you/.volta/bin'
    )
  })

  it('still finds Homebrew when the shell cannot be asked', async () => {
    for (const readShellPath of [async () => null, async () => Promise.reject(new Error('boom'))]) {
      const result = await resolveDesktopPath({
        platform: 'darwin',
        home: '/Users/you',
        currentPath: '/usr/bin:/bin',
        readShellPath,
        isDirectory: (dir) => dir === '/opt/homebrew/bin'
      })
      expect(result).toBe('/usr/bin:/bin:/opt/homebrew/bin')
    }
  })
})

// These start real shells, so they run where the code runs: macOS (the Mac build runs the suite).
describe.skipIf(process.platform === 'win32')('readLoginShellPath', () => {
  it('returns the PATH a login shell sets up', async () => {
    const home = await fs.mkdtemp(path.join(os.tmpdir(), 'gantry-home-'))
    created.push(home)
    const found = await readLoginShellPath({
      shell: '/bin/sh',
      env: { HOME: home, PATH: '/usr/bin:/bin', SHELL: '/bin/sh' }
    })
    expect(found).toBeTypeOf('string')
    expect(found?.split(':')).toContain('/usr/bin')
  })

  it('gives up on a shell that hangs instead of holding up the app', async () => {
    const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'gantry-shell-'))
    created.push(dir)
    const shell = path.join(dir, 'slow-shell')
    await fs.writeFile(shell, '#!/bin/sh\nsleep 20\n', { mode: 0o755 })
    const started = Date.now()
    expect(await readLoginShellPath({ shell, timeoutMs: 300 })).toBeNull()
    expect(Date.now() - started).toBeLessThan(3000)
  })
})
