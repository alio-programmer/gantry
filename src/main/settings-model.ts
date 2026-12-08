import { DEFAULT_HOTKEY } from '@shared/constants'
import type { AppSettings } from '@shared/types'

/**
 * Control+Alt+Space on Windows. On a Mac that chord (⌃⌥Space) switches keyboard input sources, and
 * the near alternatives belong to popular apps (⇧⌘Space: 1Password and VS Code; ⌃⌥ letters:
 * Rectangle), so the Mac default adds ⌘ to the Windows chord.
 */
export function defaultHotkey(platform: NodeJS.Platform = process.platform): string {
  return platform === 'darwin' ? 'Control+Alt+Command+Space' : DEFAULT_HOTKEY
}

export const DEFAULT_SETTINGS: AppSettings = {
  hotkey: defaultHotkey(),
  hotkeyEnabled: true,
  launchOnLogin: false,
  autoOpenBrowser: true,
  notifyOnReady: true,
  startCollapsed: false,
  windowBounds: null
}

/** Fills gaps and drops garbage, so a hand-edited or older settings record can never break boot. */
export function normalizeSettings(doc: Partial<AppSettings> | null | undefined): AppSettings {
  const bounds = doc?.windowBounds
  return {
    hotkey: typeof doc?.hotkey === 'string' && doc.hotkey.trim() ? doc.hotkey : DEFAULT_SETTINGS.hotkey,
    hotkeyEnabled:
      typeof doc?.hotkeyEnabled === 'boolean' ? doc.hotkeyEnabled : DEFAULT_SETTINGS.hotkeyEnabled,
    launchOnLogin:
      typeof doc?.launchOnLogin === 'boolean' ? doc.launchOnLogin : DEFAULT_SETTINGS.launchOnLogin,
    autoOpenBrowser:
      typeof doc?.autoOpenBrowser === 'boolean'
        ? doc.autoOpenBrowser
        : DEFAULT_SETTINGS.autoOpenBrowser,
    notifyOnReady:
      typeof doc?.notifyOnReady === 'boolean' ? doc.notifyOnReady : DEFAULT_SETTINGS.notifyOnReady,
    startCollapsed:
      typeof doc?.startCollapsed === 'boolean'
        ? doc.startCollapsed
        : DEFAULT_SETTINGS.startCollapsed,
    windowBounds:
      bounds &&
      typeof bounds.x === 'number' &&
      typeof bounds.y === 'number' &&
      Number.isFinite(bounds.x) &&
      Number.isFinite(bounds.y)
        ? { x: Math.round(bounds.x), y: Math.round(bounds.y) }
        : null
  }
}
