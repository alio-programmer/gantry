import type { KeyboardEvent as ReactKeyboardEvent } from 'react'
import type { DbState } from '@shared/types'

export function formatDuration(ms: number): string {
  const totalSeconds = Math.max(0, Math.floor(ms / 1000))
  if (totalSeconds < 60) return `${totalSeconds}s`
  const minutes = Math.floor(totalSeconds / 60)
  const seconds = totalSeconds % 60
  if (minutes < 10) return `${minutes}m ${String(seconds).padStart(2, '0')}s`
  if (minutes < 60) return `${minutes}m`
  const hours = Math.floor(minutes / 60)
  const remainingMinutes = minutes % 60
  if (hours < 24) return `${hours}h ${String(remainingMinutes).padStart(2, '0')}m`
  const days = Math.floor(hours / 24)
  return `${days}d ${hours % 24}h`
}

/** Apple's own modifier symbols, as System Settings and every Mac menu print them. */
const MAC_MODIFIERS: Record<string, string> = {
  control: '⌃',
  ctrl: '⌃',
  alt: '⌥',
  option: '⌥',
  shift: '⇧',
  command: '⌘',
  cmd: '⌘',
  commandorcontrol: '⌘',
  cmdorctrl: '⌘',
  super: '⌘',
  meta: '⌘'
}

export function hotkeyParts(accelerator: string, platform?: string): string[] {
  const mac = platform === 'darwin'
  return accelerator
    .split('+')
    .map((part) => part.trim())
    .filter(Boolean)
    .map((part) => {
      const lower = part.toLowerCase()
      if (mac && MAC_MODIFIERS[lower]) return MAC_MODIFIERS[lower]
      if (lower === 'commandorcontrol' || lower === 'control' || lower === 'ctrl') return 'Ctrl'
      if (lower === 'cmd' || lower === 'command') return 'Cmd'
      if (lower === 'super' || lower === 'meta') return 'Win'
      if (lower === 'alt' || lower === 'option') return 'Alt'
      if (lower === 'shift') return 'Shift'
      if (lower === 'space') return 'Space'
      if (lower === 'up') return '↑'
      if (lower === 'down') return '↓'
      if (lower === 'left') return '←'
      if (lower === 'right') return '→'
      return part.length === 1 ? part.toUpperCase() : part
    })
}

const KEY_ALIASES: Record<string, string> = {
  ' ': 'Space',
  arrowup: 'Up',
  arrowdown: 'Down',
  arrowleft: 'Left',
  arrowright: 'Right',
  escape: 'Esc',
  enter: 'Enter',
  tab: 'Tab',
  backspace: 'Backspace',
  delete: 'Delete',
  home: 'Home',
  end: 'End',
  pageup: 'PageUp',
  pagedown: 'PageDown'
}

/** Physical keys whose typed character Option (or Shift) changes on a Mac, named the way Electron expects. */
const CODE_KEYS: Record<string, string> = {
  Space: 'Space',
  Minus: '-',
  Equal: '=',
  BracketLeft: '[',
  BracketRight: ']',
  Backslash: '\\',
  Semicolon: ';',
  Quote: "'",
  Comma: ',',
  Period: '.',
  Slash: '/',
  Backquote: '`'
}

function keyFromCode(code: string): string | null {
  const letter = /^Key([A-Z])$/.exec(code)
  if (letter) return letter[1]
  const digit = /^Digit([0-9])$/.exec(code)
  if (digit) return digit[1]
  return CODE_KEYS[code] ?? null
}

export function acceleratorFromEvent(event: ReactKeyboardEvent, platform?: string): string | null {
  const mac = platform === 'darwin'
  const modifierKeys = ['Control', 'Alt', 'Shift', 'Meta']
  if (modifierKeys.includes(event.key)) return null
  if (!event.ctrlKey && !event.altKey && !event.metaKey) return null

  const modifiers: string[] = []
  if (event.ctrlKey) modifiers.push('Control')
  if (event.altKey) modifiers.push('Alt')
  if (event.shiftKey) modifiers.push('Shift')
  if (event.metaKey) modifiers.push(mac ? 'Command' : 'Super')

  // Option turns keys into other characters on a Mac (⌥G types ©, ⌥Space a no-break space), so
  // read the physical key there instead of the character it typed.
  let key = (mac ? keyFromCode(event.code) : null) ?? KEY_ALIASES[event.key.toLowerCase()] ?? event.key
  if (key.length === 1) key = key.toUpperCase()
  if (/^F\d{1,2}$/i.test(key)) key = key.toUpperCase()
  if (key.length === 0) return null

  return [...modifiers, key].join('+')
}

export function cleanErrorMessage(error: unknown): string {
  const message =
    error instanceof Error ? error.message : typeof error === 'string' ? error : 'Something went wrong.'
  return message.replace(/^Error invoking remote method '[^']+': (?:Error: )?/, '')
}

export function statusLabel(status: string): string {
  if (status === 'starting') return 'Starting'
  if (status === 'running') return 'Running'
  if (status === 'stopping') return 'Stopping'
  if (status === 'error') return 'Needs attention'
  return 'Stopped'
}

/** Zero-padded count for the board fraction, e.g. 02/04. */
export function padCount(value: number): string {
  return String(Math.max(0, value)).padStart(2, '0')
}

/** What the user calls their storage backend. */
export function storageLabel(db: Pick<DbState, 'kind'> | null | undefined): string {
  return db?.kind === 'file' ? 'Local storage' : 'MongoDB'
}
