import { globalShortcut } from 'electron'

export interface HotkeyState {
  accelerator: string | null
  registered: boolean
  error: string | null
}

export class HotkeyManager {
  private accelerator: string | null = null
  private registered = false
  private enabled = false
  private lastError: string | null = null
  private readonly onTrigger: () => void

  constructor(onTrigger: () => void) {
    this.onTrigger = onTrigger
  }

  getState(): HotkeyState {
    return {
      accelerator: this.accelerator,
      registered: this.registered,
      error: this.lastError
    }
  }

  apply(accelerator: string, enabled: boolean): HotkeyState {
    const previous = this.accelerator
    if (previous) {
      try {
        globalShortcut.unregister(previous)
      } catch {
        // ignore stale shortcut
      }
    }

    this.registered = false
    this.lastError = null
    this.accelerator = accelerator
    this.enabled = enabled

    if (!enabled) {
      return this.getState()
    }

    try {
      const ok = globalShortcut.register(accelerator, () => {
        try {
          this.onTrigger()
        } catch {
          // never let a shortcut callback crash the app
        }
      })
      if (!ok) throw new Error('registration failed')
      this.registered = true
    } catch {
      this.registered = false
      this.lastError = 'That shortcut is already used by another app. Try a different combination.'
      if (previous && previous !== accelerator) {
        try {
          this.registered = globalShortcut.register(previous, () => {
            try {
              this.onTrigger()
            } catch {
              // ignore
            }
          })
          if (this.registered) this.accelerator = previous
        } catch {
          this.registered = false
        }
      }
    }

    return this.getState()
  }

  suspend(): void {
    if (!this.accelerator) return
    try {
      globalShortcut.unregister(this.accelerator)
    } catch {
      // ignore
    }
    this.registered = false
  }

  resume(): void {
    if (!this.accelerator || !this.enabled || this.registered) return
    try {
      this.registered = globalShortcut.register(this.accelerator, () => {
        try {
          this.onTrigger()
        } catch {
          // ignore
        }
      })
      this.lastError = this.registered ? null : 'That shortcut is already used by another app.'
    } catch {
      this.registered = false
      this.lastError = 'That shortcut is already used by another app.'
    }
  }

  dispose(): void {
    try {
      globalShortcut.unregisterAll()
    } catch {
      // ignore
    }
    this.registered = false
  }
}
