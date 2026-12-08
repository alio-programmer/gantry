import { promises as fs } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import {
  checkedToolOf,
  findOnPath,
  leadingCommand,
  missingToolNotice,
  missingToolWarning,
  type CheckedTool
} from '../src/main/toolchain'

const created: string[] = []

async function folderWith(...files: string[]): Promise<string> {
  const folder = await fs.mkdtemp(path.join(os.tmpdir(), 'gantry-tools-'))
  created.push(folder)
  for (const file of files) await fs.writeFile(path.join(folder, file), '', 'utf8')
  return folder
}

afterEach(async () => {
  await Promise.all(created.splice(0).map((folder) => fs.rm(folder, { recursive: true, force: true })))
})

describe('checkedToolOf', () => {
  it('names the package managers and node', () => {
    expect(checkedToolOf('npm run dev')).toBe('npm')
    expect(checkedToolOf('pnpm run dev')).toBe('pnpm')
    expect(checkedToolOf('yarn dev')).toBe('yarn')
    expect(checkedToolOf('bun run dev')).toBe('bun')
    expect(checkedToolOf('node server.js 3000')).toBe('node')
    expect(checkedToolOf('npx vite')).toBe('npx')
  })

  it('ignores case, quotes, an executable extension and leading spaces', () => {
    expect(checkedToolOf('  NPM run dev')).toBe('npm')
    expect(checkedToolOf('npm.cmd run dev')).toBe('npm')
    expect(checkedToolOf('"npm" run dev')).toBe('npm')
    expect(checkedToolOf('node.exe app.js')).toBe('node')
  })

  it('leaves everything else to the shell', () => {
    expect(checkedToolOf('python app.py')).toBeNull()
    expect(checkedToolOf('docker compose up')).toBeNull()
    expect(checkedToolOf('set PORT=3000 && npm run dev')).toBeNull()
    expect(checkedToolOf('cd web && npm run dev')).toBeNull()
    expect(checkedToolOf('cross-env PORT=3000 npm run dev')).toBeNull()
    expect(checkedToolOf('')).toBeNull()
    expect(checkedToolOf('   ')).toBeNull()
  })

  it('does not treat an explicit location as a PATH lookup', () => {
    expect(checkedToolOf('C:\\tools\\node.exe app.js')).toBeNull()
    expect(checkedToolOf('.\\node_modules\\.bin\\vite')).toBeNull()
    expect(checkedToolOf('"C:\\Program Files\\nodejs\\npm.cmd" run dev')).toBeNull()
    expect(leadingCommand('"unterminated npm')).toBeNull()
  })
})

describe('findOnPath', () => {
  const windows = { platform: 'win32' } as const

  it('finds a .cmd shim through PATHEXT', async () => {
    const dir = await folderWith('npm.cmd')
    const found = findOnPath('npm', { ...windows, env: { Path: dir, PATHEXT: '.exe;.cmd' } })
    expect(found).toBe(path.join(dir, 'npm.cmd'))
  })

  it('reads PATH whatever its capitalisation', async () => {
    const dir = await folderWith('bun.exe')
    expect(findOnPath('bun', { ...windows, env: { PATH: dir, PATHEXT: '.exe' } })).not.toBeNull()
    expect(findOnPath('bun', { ...windows, env: { path: dir, PATHEXT: '.exe' } })).not.toBeNull()
  })

  it('returns null when the tool is in no PATH folder', async () => {
    const dir = await folderWith('node.exe')
    expect(findOnPath('pnpm', { ...windows, env: { Path: dir, PATHEXT: '.exe;.cmd' } })).toBeNull()
  })

  it('returns null for an empty or missing PATH', () => {
    expect(findOnPath('npm', { ...windows, env: { Path: '' } })).toBeNull()
    expect(findOnPath('npm', { ...windows, env: {} })).toBeNull()
  })

  it('does not count an extensionless shell script the Windows shell cannot run', async () => {
    const dir = await folderWith('npm')
    expect(findOnPath('npm', { ...windows, env: { Path: dir, PATHEXT: '.exe;.cmd' } })).toBeNull()
  })

  it('accepts a name that already carries its extension', async () => {
    const dir = await folderWith('npm.cmd')
    const found = findOnPath('npm.cmd', { ...windows, env: { Path: dir, PATHEXT: '.exe;.cmd' } })
    expect(found).toBe(path.join(dir, 'npm.cmd'))
  })

  it('searches the working folder first, as the Windows shell does', async () => {
    const project = await folderWith('bun.exe')
    const elsewhere = await folderWith()
    const env = { Path: elsewhere, PATHEXT: '.exe' }
    expect(findOnPath('bun', { ...windows, env })).toBeNull()
    expect(findOnPath('bun', { ...windows, env, cwd: project })).toBe(path.join(project, 'bun.exe'))
  })

  it('strips quotes around a PATH entry and skips empty ones', async () => {
    const dir = await folderWith('yarn.cmd')
    const found = findOnPath('yarn', { ...windows, env: { Path: `;;"${dir}";`, PATHEXT: '.cmd' } })
    expect(found).toBe(path.join(dir, 'yarn.cmd'))
  })

  it('falls back to the default extensions when PATHEXT is unset', async () => {
    const dir = await folderWith('npm.CMD')
    expect(findOnPath('npm', { ...windows, env: { Path: dir } })).not.toBeNull()
  })

  it('does not mistake a folder for a tool', async () => {
    const dir = await folderWith()
    await fs.mkdir(path.join(dir, 'npm.cmd'))
    expect(findOnPath('npm', { ...windows, env: { Path: dir, PATHEXT: '.cmd' } })).toBeNull()
  })
})

describe('missing tool wording', () => {
  const tools: CheckedTool[] = ['node', 'npm', 'npx', 'pnpm', 'yarn', 'bun']

  it('keeps the row summary short enough for two lines of the panel', () => {
    for (const tool of tools) {
      expect(missingToolNotice(tool).summary.length).toBeLessThanOrEqual(90)
    }
  })

  it('sends npm and node users to Node.js, and bun users to bun', () => {
    expect(missingToolNotice('npm').summary).toBe('npm was not found. Install Node.js, then restart Gantry.')
    expect(missingToolNotice('node').summary).toBe('node was not found. Install Node.js, then restart Gantry.')
    expect(missingToolNotice('pnpm').summary).toBe('pnpm was not found. Install pnpm, then restart Gantry.')
    expect(missingToolNotice('bun').summary).toBe('bun was not found. Install bun, then restart Gantry.')
    expect(missingToolNotice('pnpm').details.join(' ')).toContain('Node.js')
    expect(missingToolNotice('bun').details.join(' ')).not.toContain('Node.js')
  })

  it('explains the restart and the version-manager catch in the log', () => {
    for (const platform of ['win32', 'darwin'] as const) {
      const details = missingToolNotice('npm', platform).details.join(' ')
      expect(details).toContain('quit Gantry')
      expect(details).toContain('nvm, fnm or Volta')
    }
  })

  it('speaks Windows on Windows and Mac on a Mac', () => {
    const windows = missingToolNotice('npm', 'win32').details.join(' ')
    expect(windows).toContain("this PC's PATH")
    expect(windows).toContain('tray menu')
    expect(windows).toContain('sign out of Windows')

    const mac = missingToolNotice('npm', 'darwin').details.join(' ')
    expect(mac).toContain("this Mac's PATH")
    expect(mac).toContain('menu bar icon')
    expect(mac).not.toMatch(/Windows|\bPC\b|tray/)
    expect(missingToolNotice('npm', 'darwin').summary).toBe(missingToolNotice('npm', 'win32').summary)
  })

  it('words the add-time warning without the restart advice', () => {
    expect(missingToolWarning('yarn', 'win32')).toBe(
      "yarn was not found on this PC's PATH. Install yarn before starting this project."
    )
    expect(missingToolWarning('yarn', 'darwin')).toBe(
      "yarn was not found on this Mac's PATH. Install yarn before starting this project."
    )
    expect(missingToolWarning('npx')).toContain('Install Node.js')
  })
})

describe('findOnPath on macOS and Linux', () => {
  // A Windows temp folder carries a drive colon, which a POSIX PATH would split, so this runs on
  // the platforms it describes (the Mac build runs the suite on a Mac).
  it.skipIf(process.platform === 'win32')('finds an extensionless tool on a colon-separated PATH', async () => {
    const dir = await folderWith('npm')
    const empty = await folderWith()
    const found = findOnPath('npm', { platform: process.platform, env: { PATH: `${empty}::${dir}` } })
    expect(found).toBe(path.join(dir, 'npm'))
    expect(findOnPath('pnpm', { platform: process.platform, env: { PATH: dir } })).toBeNull()
  })
})
