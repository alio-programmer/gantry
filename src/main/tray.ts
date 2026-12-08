import { Menu, Tray, nativeImage, type NativeImage } from 'electron'
import { APP_NAME } from '@shared/constants'
import type { Runtime } from '@shared/types'
import type { ProcessManager } from './process-manager'
import type { WindowController } from './window'
import idleIcon from '../../resources/tray-idle.ico?asset'
import liveIcon from '../../resources/tray-live.ico?asset'
import startingIcon from '../../resources/tray-starting.ico?asset'
import errorIcon from '../../resources/tray-error.ico?asset'
// The macOS menu bar cannot read .ico files. Each PNG has an @2x sibling beside it, which
// nativeImage picks up by name for Retina displays.
import idleIconMac from '../../resources/tray-idle.png?asset'
import liveIconMac from '../../resources/tray-live.png?asset'
import startingIconMac from '../../resources/tray-starting.png?asset'
import errorIconMac from '../../resources/tray-error.png?asset'

const IS_MAC = process.platform === 'darwin'

/** The mark's lamp is the status light for the whole board: unlit, live, starting, or fault. */
type TrayState = 'idle' | 'live' | 'starting' | 'error'

const ICON_PATHS: Record<TrayState, string> = IS_MAC
  ? { idle: idleIconMac, live: liveIconMac, starting: startingIconMac, error: errorIconMac }
  : { idle: idleIcon, live: liveIcon, starting: startingIcon, error: errorIcon }

export interface TrayControllerOptions {
  windowController: WindowController
  manager: ProcessManager
  projectCount: () => number
  getRuntimes: () => Runtime[]
  onStartAll: () => void
  onStopAll: () => void
  onOpenSettings: () => void
  onQuit: () => void
}

export class TrayController {
  private tray: Tray
  private state: TrayState = 'idle'
  private menu: Menu | null = null
  private readonly images = new Map<TrayState, NativeImage>()
  private readonly options: TrayControllerOptions

  constructor(options: TrayControllerOptions) {
    this.options = options
    this.tray = new Tray(this.image('idle'))
    this.tray.on('click', (event) => {
      // Control-click is a Mac's right-click for anyone without a secondary click set up. When it
      // arrives as a click rather than a right-click, it carries ctrlKey.
      if (IS_MAC && event.ctrlKey) {
        this.popUpMenu()
        return
      }
      this.options.windowController.toggleVisibility()
      this.update()
    })
    if (IS_MAC) {
      // A menu attached with setContextMenu opens on every click on macOS, which would take the
      // left click away from the panel. Pop it up on right-click instead, so the icon behaves as
      // it does in the Windows tray.
      this.tray.on('right-click', () => this.popUpMenu())
    }
    this.update()
  }

  private popUpMenu(): void {
    if (this.menu) this.tray.popUpContextMenu(this.menu)
  }

  private image(state: TrayState): NativeImage {
    let image = this.images.get(state)
    if (!image) {
      image = nativeImage.createFromPath(ICON_PATHS[state])
      this.images.set(state, image)
    }
    return image
  }

  update(): void {
    const { windowController, manager, projectCount, getRuntimes } = this.options
    const live = manager.liveCount()
    const total = projectCount()
    const visible = windowController.isVisible()

    const runtimes = getRuntimes()
    const running = runtimes.filter((runtime) => runtime.status === 'running').length
    const starting = runtimes.filter((runtime) => runtime.status === 'starting').length
    const failed = runtimes.filter((runtime) => runtime.status === 'error').length

    const next: TrayState =
      failed > 0 ? 'error' : running > 0 ? 'live' : starting > 0 ? 'starting' : 'idle'
    if (next !== this.state) {
      this.state = next
      this.tray.setImage(this.image(next))
    }

    const parts = [
      running > 0 ? `${running} running` : null,
      starting > 0 ? `${starting} starting` : null,
      failed > 0 ? `${failed} failed` : null
    ].filter(Boolean)
    this.tray.setToolTip(`${APP_NAME} — ${parts.length > 0 ? parts.join(', ') : 'all idle'}`)

    const menu = Menu.buildFromTemplate([
      {
        label: visible ? `Hide ${APP_NAME}` : `Show ${APP_NAME}`,
        click: () => {
          if (windowController.isVisible()) windowController.hide()
          else windowController.show(true)
          this.update()
        }
      },
      { type: 'separator' },
      {
        label: 'Start all',
        enabled: total > 0 && live < total,
        click: () => this.options.onStartAll()
      },
      {
        label: 'Stop all',
        enabled: live > 0,
        click: () => this.options.onStopAll()
      },
      { type: 'separator' },
      {
        label: 'Settings…',
        click: () => this.options.onOpenSettings()
      },
      { type: 'separator' },
      {
        label: `Quit ${APP_NAME}`,
        click: () => this.options.onQuit()
      }
    ])
    this.menu = menu
    if (!IS_MAC) this.tray.setContextMenu(menu)
  }

  destroy(): void {
    this.tray.destroy()
  }
}
