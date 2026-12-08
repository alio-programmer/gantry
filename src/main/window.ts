import { app, BrowserWindow, screen } from 'electron'
import { APP_NAME, WINDOW } from '@shared/constants'
import type { WindowBounds } from '@shared/types'
import appIcon from '../../resources/icon.png?asset'

const IS_MAC = process.platform === 'darwin'

export interface WindowControllerOptions {
  initialCollapsed: boolean
  initialBounds: WindowBounds | null
  preloadPath: string
  rendererUrl: string | null
  indexHtml: string
  autostart: boolean
  query: Record<string, string>
  onBoundsChange: (bounds: WindowBounds) => void
}

export class WindowController {
  private win: BrowserWindow | null = null
  private collapsed: boolean
  private quitting = false
  private skipMoveUntil = 0
  private moveTimer: NodeJS.Timeout | null = null
  private readonly options: WindowControllerOptions

  constructor(options: WindowControllerOptions) {
    this.options = options
    this.collapsed = options.initialCollapsed
  }

  get currentCollapsed(): boolean {
    return this.collapsed
  }

  get browserWindow(): BrowserWindow | null {
    return this.win
  }

  isVisible(): boolean {
    return Boolean(this.win && !this.win.isDestroyed() && this.win.isVisible())
  }

  isFocused(): boolean {
    return Boolean(this.win && !this.win.isDestroyed() && this.win.isFocused())
  }

  isQuitting(): boolean {
    return this.quitting
  }

  setQuitting(): void {
    this.quitting = true
  }

  create(): BrowserWindow {
    const bounds = this.resolveBounds()
    const win = new BrowserWindow({
      width: WINDOW.width,
      height: this.collapsed ? WINDOW.collapsedHeight : WINDOW.expandedHeight,
      x: bounds.x,
      y: bounds.y,
      show: false,
      frame: false,
      transparent: true,
      backgroundColor: '#00000000',
      resizable: false,
      maximizable: false,
      minimizable: false,
      fullscreenable: false,
      skipTaskbar: true,
      alwaysOnTop: true,
      hasShadow: false,
      movable: true,
      roundedCorners: true,
      title: APP_NAME,
      icon: appIcon,
      webPreferences: {
        preload: this.options.preloadPath,
        sandbox: true,
        contextIsolation: true,
        nodeIntegration: false,
        webviewTag: false,
        spellcheck: false,
        devTools: !app.isPackaged
      }
    })

    this.win = win
    win.setMenuBarVisibility(false)
    this.applyTopmost()
    win.setSkipTaskbar(true)
    if (IS_MAC) {
      // Follow the user across desktops (Spaces) and over full-screen apps, the way the panel sits
      // above everything on Windows. Gantry is already a menu-bar (UIElement) app, so the process
      // type needs no switching.
      win.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true, skipTransformProcessType: true })
    }

    win.on('close', (event) => {
      if (this.quitting) return
      event.preventDefault()
      this.hide()
    })

    win.on('moved', () => {
      if (this.quitting || Date.now() < this.skipMoveUntil) return
      if (this.moveTimer) clearTimeout(this.moveTimer)
      this.moveTimer = setTimeout(() => {
        this.moveTimer = null
        if (!win.isDestroyed() && !this.quitting) {
          const [x, y] = win.getPosition()
          this.options.onBoundsChange({ x, y })
        }
      }, 450)
    })

    win.on('closed', () => {
      this.win = null
    })

    win.once('ready-to-show', () => {
      this.applyTopmost()
      if (this.options.autostart) {
        win.showInactive()
      } else {
        win.show()
        this.focusWindow(win)
      }
      this.applyTopmost()
    })

    win.webContents.on('will-navigate', (event) => {
      event.preventDefault()
    })
    win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))

    const params = new URLSearchParams(this.options.query)
    if (this.options.rendererUrl) {
      const url = new URL(this.options.rendererUrl)
      params.forEach((value, key) => url.searchParams.set(key, value))
      void win.loadURL(url.toString())
    } else {
      void win.loadFile(this.options.indexHtml, {
        query: Object.fromEntries(params.entries())
      })
    }

    return win
  }

  private resolveBounds(): WindowBounds {
    const cursor = screen.getCursorScreenPoint()
    const fallbackDisplay = screen.getDisplayNearestPoint(cursor)
    const area = fallbackDisplay.workArea
    const defaultBounds: WindowBounds = {
      x: area.x + area.width - WINDOW.width - WINDOW.margin,
      y: area.y + WINDOW.margin
    }
    const candidate = this.options.initialBounds ?? defaultBounds
    return this.clampBounds(candidate)
  }

  private clampBounds(bounds: WindowBounds): WindowBounds {
    const height = this.collapsed ? WINDOW.collapsedHeight : WINDOW.expandedHeight
    const display = screen.getDisplayMatching({
      x: bounds.x,
      y: bounds.y,
      width: WINDOW.width,
      height
    })
    const area = display.workArea
    const maxX = area.x + area.width - WINDOW.width - WINDOW.margin
    const maxY = area.y + area.height - height - WINDOW.margin
    return {
      x: Math.min(Math.max(bounds.x, area.x + WINDOW.margin), maxX),
      y: Math.min(Math.max(bounds.y, area.y + WINDOW.margin), maxY)
    }
  }

  private applyTopmost(): void {
    if (!this.win || this.win.isDestroyed()) return
    // Electron's default 'floating' level does not set WS_EX_TOPMOST on
    // current Windows builds. 'normal' applies plain always-on-top.
    this.win.setAlwaysOnTop(true, process.platform === 'win32' ? 'normal' : 'floating')
  }

  setCollapsed(collapsed: boolean): void {
    if (this.collapsed === collapsed) {
      this.win?.webContents.send('evt:collapsed', collapsed)
      return
    }
    this.collapsed = collapsed
    const win = this.win
    if (!win || win.isDestroyed()) return

    const [currentX, currentY] = win.getPosition()
    const height = collapsed ? WINDOW.collapsedHeight : WINDOW.expandedHeight
    const display = screen.getDisplayMatching({
      x: currentX,
      y: currentY,
      width: WINDOW.width,
      height
    })
    const area = display.workArea
    const x = Math.min(
      Math.max(currentX, area.x + WINDOW.margin),
      area.x + area.width - WINDOW.width - WINDOW.margin
    )
    const y = Math.min(
      Math.max(currentY, area.y + WINDOW.margin),
      area.y + area.height - height - WINDOW.margin
    )

    this.skipMoveUntil = Date.now() + 300
    win.setBounds({ x, y, width: WINDOW.width, height })
    this.applyTopmost()
    win.webContents.send('evt:collapsed', collapsed)
  }

  /** A menu-bar app on macOS is not active just because its window shows, so it activates itself. */
  private focusWindow(win: BrowserWindow): void {
    if (IS_MAC) app.focus({ steal: true })
    win.focus()
  }

  show(focus = true): void {
    if (!this.win || this.win.isDestroyed()) return
    const bounds = this.clampBounds({
      x: this.win.getBounds().x,
      y: this.win.getBounds().y
    })
    this.win.setPosition(bounds.x, bounds.y)
    // hide() below, or ⌘H, may have hidden the whole app on macOS; a hidden app shows no windows.
    if (IS_MAC) app.show()
    this.win.show()
    this.applyTopmost()
    if (focus) this.focusWindow(this.win)
  }

  hide(): void {
    if (!this.win || this.win.isDestroyed()) return
    const hadFocus = this.win.isFocused()
    this.win.hide()
    // Hand the keyboard back to the app the user was in, as Windows does when the panel hides.
    // Otherwise a menu-bar app stays active with no window and keystrokes go nowhere.
    if (IS_MAC && hadFocus) app.hide()
  }

  toggleVisibility(): void {
    if (!this.win || this.win.isDestroyed()) return
    if (this.win.isVisible() && this.win.isFocused()) {
      this.hide()
    } else {
      this.show(true)
    }
  }

  send(channel: string, ...payload: unknown[]): void {
    if (!this.win || this.win.isDestroyed()) return
    this.win.webContents.send(channel, ...payload)
  }

  destroy(): void {
    if (this.moveTimer) {
      clearTimeout(this.moveTimer)
      this.moveTimer = null
    }
    this.setQuitting()
    this.win?.destroy()
    this.win = null
  }
}
