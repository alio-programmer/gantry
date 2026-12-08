import { useEffect, useRef, useState } from 'react'
import { RefreshCw } from 'lucide-react'
import type { AppInfo, AppSettings, DbState } from '@shared/types'
import {
  acceleratorFromEvent,
  hotkeyParts,
  storageLabel
} from '../lib/format'
import { PathLabel } from '../components/PathLabel'
import {
  cn,
  GhostButton,
  Kbd,
  SectionLabel,
  SheetHeader,
  Spinner,
  SwitchVisual,
  ToggleRow
} from '../components/ui'

type EditableSettings = 'launchOnLogin' | 'autoOpenBrowser' | 'notifyOnReady' | 'startCollapsed'

export function SettingsView({
  settings,
  appInfo,
  db,
  hotkeyRegistered,
  hotkeyError,
  onBack,
  onUpdate,
  onSetHotkey,
  onSuspendHotkey,
  onResumeHotkey,
  onRetryDb,
  onOpenStartupSettings,
  addToast
}: {
  settings: AppSettings
  appInfo: AppInfo
  db: DbState
  hotkeyRegistered: boolean
  hotkeyError: string | null
  onBack: () => void
  onUpdate: (patch: Partial<Omit<AppSettings, 'windowBounds' | 'hotkey' | 'hotkeyEnabled'>>) => Promise<boolean>
  onSetHotkey: (hotkey: string, enabled: boolean) => Promise<{ ok: boolean; error?: string }>
  onSuspendHotkey: () => Promise<void>
  onResumeHotkey: () => Promise<void>
  onRetryDb: () => Promise<void>
  onOpenStartupSettings: () => Promise<void>
  addToast: (toast: { kind: 'error' | 'success' | 'info'; message: string; detail?: string }) => void
}) {
  const [recording, setRecording] = useState(false)
  const [hotkeyDraftError, setHotkeyDraftError] = useState<string | null>(null)
  const [savingHotkey, setSavingHotkey] = useState(false)
  const [retrying, setRetrying] = useState(false)
  const captureRef = useRef<HTMLDivElement>(null)
  const suspendedRef = useRef(false)
  const resumeRef = useRef(onResumeHotkey)
  resumeRef.current = onResumeHotkey
  const dbConnected = db.status === 'connected'
  const storage = storageLabel(db)

  useEffect(() => {
    if (recording) captureRef.current?.focus()
  }, [recording])

  useEffect(() => {
    return () => {
      if (suspendedRef.current) {
        suspendedRef.current = false
        void resumeRef.current()
      }
    }
  }, [])

  const beginRecording = async (): Promise<void> => {
    if (suspendedRef.current) return
    await onSuspendHotkey()
    suspendedRef.current = true
    setHotkeyDraftError(null)
    setRecording(true)
  }

  const cancelRecording = async (): Promise<void> => {
    if (suspendedRef.current) {
      suspendedRef.current = false
      await onResumeHotkey()
    }
    setRecording(false)
    setHotkeyDraftError(null)
  }

  const saveHotkey = async (accelerator: string, enabled: boolean): Promise<void> => {
    setSavingHotkey(true)
    setHotkeyDraftError(null)
    const result = await onSetHotkey(accelerator, enabled)
    setSavingHotkey(false)
    if (result.ok) {
      suspendedRef.current = false
      setRecording(false)
      addToast({ kind: 'success', message: 'Shortcut updated' })
    } else {
      setHotkeyDraftError(result.error ?? 'That shortcut could not be used.')
    }
  }

  const toggle = (key: EditableSettings, value: boolean): void => {
    void onUpdate({
      [key]: value
    } as Partial<Omit<AppSettings, 'windowBounds' | 'hotkey' | 'hotkeyEnabled'>>)
  }

  const retry = async (): Promise<void> => {
    setRetrying(true)
    await onRetryDb()
    setRetrying(false)
  }

  const mac = appInfo.platform === 'darwin'
  const platformName =
    appInfo.platform === 'win32' ? 'Windows' : mac ? 'macOS' : 'Linux'
  const keys = hotkeyParts(settings.hotkey, appInfo.platform)

  return (
    <div className="sheet-enter flex h-full min-h-0 flex-col">
      <SheetHeader title="Settings" subtitle="Gantry preferences" onBack={onBack} />

      <div className="min-h-0 flex-1 overflow-y-auto px-3.5 pb-4">
        {!dbConnected ? (
          <div className="mt-3 flex items-center gap-2 rounded-ctl border border-fault/25 bg-fault/[0.07] px-2.5 py-2">
            <span className="h-[6px] w-[6px] shrink-0 rounded-full bg-fault" />
            <div className="min-w-0 flex-1 text-[11px] leading-[1.45] text-fault">
              {db.status === 'connecting'
                ? `Connecting to ${storage}…`
                : `${storage} is offline. Settings cannot be saved.`}
            </div>
            <button
              type="button"
              onClick={() => void retry()}
              disabled={retrying || db.status === 'connecting'}
              className="inline-flex h-[24px] shrink-0 items-center gap-1 rounded-ctl border border-fault/40 px-2 text-[11px] font-semibold text-fault hover:bg-fault/10 disabled:opacity-50"
            >
              {retrying ? <Spinner size={10} /> : <RefreshCw size={10} strokeWidth={1.9} />}
              Retry
            </button>
          </div>
        ) : null}

        <section className="mt-4">
          <SectionLabel>Panel</SectionLabel>
          <div className="mt-1 divide-y divide-rule">
            <ToggleRow
              label="Start collapsed"
              description="Open as the compact pill on the next launch."
              checked={settings.startCollapsed}
              onChange={(value) => toggle('startCollapsed', value)}
              disabled={!dbConnected}
            />

            <div className="py-3">
              <button
                type="button"
                role="switch"
                aria-checked={settings.hotkeyEnabled}
                aria-label="Enable the global shortcut"
                disabled={!dbConnected || savingHotkey}
                onClick={() => {
                  void (async () => {
                    if (recording) await cancelRecording()
                    await saveHotkey(settings.hotkey, !settings.hotkeyEnabled)
                  })()
                }}
                className="flex w-full items-start justify-between gap-4 text-left transition-opacity disabled:opacity-45"
              >
                <div>
                  <div className="text-[12.5px] font-medium leading-5 text-fg">Global shortcut</div>
                  <div className="mt-0.5 text-[11px] leading-[1.5] text-fg-2">
                    Show or hide the panel from anywhere.
                  </div>
                </div>
                <SwitchVisual checked={settings.hotkeyEnabled} />
              </button>

              <div className="mt-2 flex items-center gap-2">
                {recording ? (
                  <div
                    ref={captureRef}
                    tabIndex={0}
                    onKeyDown={(event) => {
                      event.preventDefault()
                      event.stopPropagation()
                      if (event.key === 'Escape') {
                        void cancelRecording()
                        return
                      }
                      const accelerator = acceleratorFromEvent(event, appInfo.platform)
                      if (!accelerator) {
                        setHotkeyDraftError(
                          mac
                            ? 'Include Control, Option or Command plus another key.'
                            : 'Include Ctrl, Alt, or Win plus another key.'
                        )
                        return
                      }
                      void saveHotkey(accelerator, true)
                    }}
                    onBlur={() => {
                      if (recording) void cancelRecording()
                    }}
                    className={cn(
                      'flex h-[28px] flex-1 items-center rounded-ctl border px-2 text-[11.5px]',
                      'border-accent/50 bg-accent/[0.07] text-accent'
                    )}
                  >
                    Press a new shortcut… <span className="ml-auto text-[10.5px] text-accent">Esc to cancel</span>
                  </div>
                ) : (
                  <div className="flex flex-1 items-center gap-1">
                    {keys.map((key, index) => (
                      <Kbd key={`${key}-${index}`}>{key}</Kbd>
                    ))}
                    {!settings.hotkeyEnabled ? (
                      <span className="ml-1 text-[11px] text-fg-3">Disabled</span>
                    ) : null}
                  </div>
                )}
                {!recording ? (
                  <GhostButton
                    type="button"
                    onClick={() => {
                      void beginRecording()
                    }}
                    disabled={!dbConnected || savingHotkey || !settings.hotkeyEnabled}
                    className="h-[28px] shrink-0 px-2.5 text-[11.5px]"
                  >
                    Change
                  </GhostButton>
                ) : null}
              </div>

              {hotkeyDraftError || hotkeyError || (settings.hotkeyEnabled && !hotkeyRegistered) ? (
                <div className="mt-1.5 text-[11px] leading-[1.45] text-fault">
                  {hotkeyDraftError ??
                    hotkeyError ??
                    'The saved shortcut is not active. Choose another combination.'}
                </div>
              ) : null}
            </div>

            {appInfo.isStore ? (
              <div className="py-3">
                <div className="flex items-start justify-between gap-4">
                  <div className="min-w-0">
                    <div className="text-[12.5px] font-medium leading-5 text-fg">Start with Windows</div>
                    <div className="mt-0.5 text-[11px] leading-[1.5] text-fg-2">
                      Windows manages this for Microsoft Store apps. Turn Gantry on under Startup apps.
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => void onOpenStartupSettings()}
                    className="app-no-drag inline-flex h-[28px] shrink-0 items-center rounded-ctl border border-accent/40 px-3 text-[11.5px] font-semibold text-accent transition-colors hover:bg-accent/10"
                  >
                    Open
                  </button>
                </div>
              </div>
            ) : (
              <ToggleRow
                label="Launch at login"
                description={mac ? 'Open Gantry when you log in to this Mac.' : 'Start Gantry with Windows.'}
                checked={settings.launchOnLogin}
                onChange={(value) => toggle('launchOnLogin', value)}
                disabled={!dbConnected || !appInfo.isPackaged}
                note={!appInfo.isPackaged ? 'Available in the packaged app.' : undefined}
              />
            )}
          </div>
        </section>

        <section className="mt-5">
          <SectionLabel>Launch behavior</SectionLabel>
          <div className="mt-1 divide-y divide-rule">
            <ToggleRow
              label="Open the browser when ready"
              description="Open the local URL once the server answers. Each project can override this."
              checked={settings.autoOpenBrowser}
              onChange={(value) => toggle('autoOpenBrowser', value)}
              disabled={!dbConnected}
            />
            <ToggleRow
              label="Desktop notifications"
              description="Notify when a project becomes ready or stops unexpectedly."
              checked={settings.notifyOnReady}
              onChange={(value) => toggle('notifyOnReady', value)}
              disabled={!dbConnected}
            />
            <div className="py-2.5 text-[11px] leading-[1.5] text-fg-3">
              Servers stop when Gantry quits. Nothing is left running in the background.
            </div>
          </div>
        </section>

        <section className="mt-5">
          <SectionLabel>Storage</SectionLabel>
          <div className="mt-1.5 rounded-ctl border border-rule bg-well px-3 py-2.5">
            <div className="flex items-center gap-2">
              <span
                className={cn(
                  'h-[7px] w-[7px] shrink-0 rounded-full',
                  db.status === 'connected'
                    ? 'bg-live'
                    : db.status === 'connecting'
                      ? 'bg-accent'
                      : 'bg-fault'
                )}
              />
              <span className="text-[12px] font-medium text-fg">
                {db.status === 'connected'
                  ? `${storage} ready`
                  : db.status === 'connecting'
                    ? `Connecting to ${storage}`
                    : `${storage} offline`}
              </span>
              {db.status === 'error' ? (
                <button
                  type="button"
                  onClick={() => void retry()}
                  disabled={retrying}
                  className="ml-auto inline-flex h-[24px] items-center gap-1 rounded-ctl border border-rule-strong px-2 text-[11px] text-fg-2 hover:border-accent hover:text-accent disabled:opacity-50"
                >
                  <RefreshCw size={11} strokeWidth={1.9} />
                  Retry
                </button>
              ) : null}
            </div>
            {db.kind === 'file' ? (
              <PathLabel path={db.uri} className="mt-1.5 font-mono text-[11px] text-fg-3" />
            ) : (
              <div className="mt-1.5 truncate font-mono text-[11px] text-fg-3" title={db.uri}>
                {db.uri} / {db.database}
              </div>
            )}
            {db.error ? (
              <div className="mt-1.5 text-[11px] leading-[1.45] text-fault">{db.error}</div>
            ) : null}
            <div className="mt-1.5 text-[11px] leading-[1.45] text-fg-3">
              Projects and preferences stay on this machine.
            </div>
          </div>
        </section>

        <section className="mt-5">
          <SectionLabel>About</SectionLabel>
          <div className="mt-1 divide-y divide-rule border-t border-rule/60">
            <div className="flex items-center justify-between py-2.5">
              <span className="text-[12px] text-fg">Gantry</span>
              <span className="t-data text-fg-2">v{appInfo.version}</span>
            </div>
            <div className="flex items-center justify-between py-2.5">
              <span className="text-[12px] text-fg">Platform</span>
              <span className="text-[11px] text-fg-2">
                {platformName}
                {appInfo.isStore ? ' · Microsoft Store' : ''}
              </span>
            </div>
          </div>
          <div className="mt-2 text-[11px] leading-[1.55] text-fg-3">
            Esc returns to the project board. Closing the window keeps Gantry in the{' '}
            {mac ? 'menu bar' : 'tray'}.
          </div>
        </section>
      </div>
    </div>
  )
}
