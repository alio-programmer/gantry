import type { KeyboardEvent as ReactKeyboardEvent } from 'react'
import { describe, expect, it } from 'vitest'
import { defaultHotkey } from '../src/main/settings-model'
import { acceleratorFromEvent, hotkeyParts } from '../src/renderer/src/lib/format'

function keyEvent(init: Partial<ReactKeyboardEvent>): ReactKeyboardEvent {
  return {
    key: '',
    code: '',
    ctrlKey: false,
    altKey: false,
    shiftKey: false,
    metaKey: false,
    ...init
  } as ReactKeyboardEvent
}

describe('default shortcut', () => {
  it('keeps Control+Alt+Space on Windows and avoids the input-source switch on a Mac', () => {
    expect(defaultHotkey('win32')).toBe('Control+Alt+Space')
    expect(defaultHotkey('darwin')).toBe('Control+Alt+Command+Space')
  })
})

describe('shortcut labels', () => {
  it('reads as before on Windows', () => {
    expect(hotkeyParts('Control+Alt+Space', 'win32')).toEqual(['Ctrl', 'Alt', 'Space'])
    expect(hotkeyParts('Super+Shift+K', 'win32')).toEqual(['Win', 'Shift', 'K'])
    expect(hotkeyParts('Control+Alt+Space')).toEqual(['Ctrl', 'Alt', 'Space'])
  })

  it("uses Apple's symbols on a Mac", () => {
    expect(hotkeyParts('Control+Alt+Command+Space', 'darwin')).toEqual(['⌃', '⌥', '⌘', 'Space'])
    expect(hotkeyParts('CommandOrControl+Shift+G', 'darwin')).toEqual(['⌘', '⇧', 'G'])
    expect(hotkeyParts('Super+Up', 'darwin')).toEqual(['⌘', '↑'])
  })
})

describe('recording a shortcut', () => {
  it('records Win as Super on Windows, as before', () => {
    expect(acceleratorFromEvent(keyEvent({ key: 'k', code: 'KeyK', metaKey: true }), 'win32')).toBe('Super+K')
    expect(acceleratorFromEvent(keyEvent({ key: ' ', code: 'Space', ctrlKey: true, altKey: true }), 'win32')).toBe(
      'Control+Alt+Space'
    )
  })

  it('records the physical key on a Mac, where Option changes the typed character', () => {
    // ⌃⌥G types "©" and ⌥Space a no-break space; the shortcut is still G and Space.
    expect(acceleratorFromEvent(keyEvent({ key: '©', code: 'KeyG', ctrlKey: true, altKey: true }), 'darwin')).toBe(
      'Control+Alt+G'
    )
    expect(acceleratorFromEvent(keyEvent({ key: ' ', code: 'Space', altKey: true, metaKey: true }), 'darwin')).toBe(
      'Alt+Command+Space'
    )
    expect(acceleratorFromEvent(keyEvent({ key: '¡', code: 'Digit1', altKey: true }), 'darwin')).toBe('Alt+1')
  })

  it('still needs a modifier', () => {
    expect(acceleratorFromEvent(keyEvent({ key: 'g', code: 'KeyG' }), 'darwin')).toBeNull()
    expect(acceleratorFromEvent(keyEvent({ key: 'Meta', code: 'MetaLeft', metaKey: true }), 'darwin')).toBeNull()
  })
})
