import { useEffect, useRef, useState, type FormEvent } from 'react'
import { FolderOpen, Trash2 } from 'lucide-react'
import type {
  DetectionResult,
  PackageManager,
  Project,
  ProjectInput,
  StarterApi
} from '@shared/types'
import { cleanErrorMessage } from '../lib/format'
import { ConfirmRemove } from '../components/ConfirmRemove'
import {
  Field,
  GhostButton,
  PrimaryButton,
  SectionLabel,
  Select,
  SheetHeader,
  Spinner,
  SwitchVisual
} from '../components/ui'

type FormErrors = Record<string, string>

export function AddEditView({
  mode,
  project,
  api,
  dbConnected,
  onBack,
  onSaved,
  onRemoved,
  addToast,
  platform
}: {
  mode: 'add' | 'edit'
  project?: Project
  api: StarterApi
  dbConnected: boolean
  /** process.platform of the main process; decides the example path shown in the folder field. */
  platform?: string
  onBack: () => void
  onSaved: (project: Project) => void
  onRemoved: (project: Project) => void
  addToast: (toast: { kind: 'error' | 'success' | 'info'; message: string; detail?: string }) => void
}) {
  const [name, setName] = useState(project?.name ?? '')
  const [folder, setFolder] = useState(project?.path ?? '')
  const [packageManager, setPackageManager] = useState<PackageManager>(
    project?.packageManager ?? 'npm'
  )
  const [script, setScript] = useState(project?.script ?? '')
  const [command, setCommand] = useState(project?.command ?? '')
  const [port, setPort] = useState(project?.port != null ? String(project.port) : '')
  const [url, setUrl] = useState(project?.url ?? '')
  const [autoOpen, setAutoOpen] = useState(project?.autoOpen ?? true)
  const [customCommand, setCustomCommand] = useState(mode === 'edit' && !project?.script)
  const [detection, setDetection] = useState<DetectionResult | null>(null)
  const [detecting, setDetecting] = useState(false)
  const [detectionError, setDetectionError] = useState<string | null>(null)
  const [errors, setErrors] = useState<FormErrors>({})
  const [formError, setFormError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [confirmRemove, setConfirmRemove] = useState(false)
  const [removing, setRemoving] = useState(false)
  const nameTouched = useRef(Boolean(project))
  const urlTouched = useRef(Boolean(project?.url))
  const initialized = useRef(false)

  const scripts = detection?.scripts ?? {}
  const scriptOptions = { ...scripts }
  if (project?.script && !scriptOptions[project.script]) {
    scriptOptions[project.script] = project.command
  }

  const clearError = (field: string): void => {
    setFormError(null)
    setErrors((previous) => {
      if (!(field in previous)) return previous
      const next = { ...previous }
      delete next[field]
      return next
    })
  }

  const applyDetection = (result: DetectionResult, preserveFields: boolean): void => {
    setDetection(result.ok ? result : null)
    setDetectionError(result.ok ? null : result.error)
    if (!result.ok) return
    setErrors({})
    setFormError(null)
    if (preserveFields) {
      setFolder(result.folder)
      return
    }
    setFolder(result.folder)
    setPackageManager(result.packageManager ?? packageManager)
    setScript(result.script ?? '')
    setCommand(result.command ?? '')
    setCustomCommand(!result.command)
    setPort(result.port != null ? String(result.port) : '')
    setUrl(result.url ?? '')
    urlTouched.current = false
    if (!nameTouched.current) setName(result.name ?? '')
  }

  const runDetect = async (target: string, preserveFields = false): Promise<void> => {
    const candidate = target.trim()
    if (!candidate) {
      setDetectionError('Choose a folder first.')
      return
    }
    setDetecting(true)
    setDetectionError(null)
    try {
      const result = await api.projects.detect(candidate)
      applyDetection(result, preserveFields)
      if (!result.ok) setDetectionError(result.error)
    } catch (error) {
      setDetectionError(cleanErrorMessage(error))
    } finally {
      setDetecting(false)
    }
  }

  useEffect(() => {
    if (mode !== 'edit' || !project || initialized.current) return
    initialized.current = true
    void runDetect(project.path, true)
    // Detection is a read-only enrichment for the edit form.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, project?.id])

  const browse = async (): Promise<void> => {
    setDetecting(true)
    setDetectionError(null)
    try {
      const result = await api.projects.pickFolder()
      if (!result) return
      if (!result.ok) {
        setFolder(result.folder)
        setDetection(null)
        setDetectionError(result.error)
        return
      }
      applyDetection(result, false)
      nameTouched.current = Boolean(name)
      if (!name && result.name) setName(result.name)
    } catch (error) {
      setDetectionError(cleanErrorMessage(error))
    } finally {
      setDetecting(false)
    }
  }

  const compose = (manager: PackageManager, scriptName: string): string =>
    scriptName ? `${manager} run ${scriptName}` : ''

  const changePackageManager = (value: PackageManager): void => {
    setPackageManager(value)
    clearError('command')
    if (!customCommand && script) setCommand(compose(value, script))
  }

  const changeScript = (value: string): void => {
    setScript(value)
    clearError('command')
    if (!customCommand) setCommand(compose(packageManager, value))
  }

  const changePort = (value: string): void => {
    const cleaned = value.replace(/[^\d]/g, '').slice(0, 5)
    const previous = port
    setPort(cleaned)
    clearError('port')
    clearError('url')
    if (!urlTouched.current || url === '' || url === `http://localhost:${previous}`) {
      setUrl(cleaned ? `http://localhost:${cleaned}` : '')
      urlTouched.current = false
    }
  }

  const validate = (): { input: ProjectInput | null; nextErrors: FormErrors } => {
    const nextErrors: FormErrors = {}
    if (!name.trim()) nextErrors.name = 'Give the project a name.'
    if (!folder.trim()) nextErrors.folder = 'Choose a project folder.'
    if (folder.trim() && !/^[a-zA-Z]:[\\/]|^\//.test(folder.trim())) {
      nextErrors.folder = 'Use an absolute folder path.'
    }
    if (!command.trim()) nextErrors.command = 'A launch command is required.'
    const portNumber = port.trim() ? Number(port.trim()) : null
    if (portNumber != null && (!Number.isInteger(portNumber) || portNumber < 1 || portNumber > 65535)) {
      nextErrors.port = 'Use a port between 1 and 65535.'
    }
    const finalUrl = url.trim() || (portNumber ? `http://localhost:${portNumber}` : '')
    if (portNumber != null && !finalUrl) {
      nextErrors.url = 'A URL is required when a port is set.'
    }
    if (finalUrl) {
      try {
        const parsed = new URL(finalUrl)
        if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
          nextErrors.url = 'Use an http:// or https:// URL.'
        }
      } catch {
        nextErrors.url = 'That URL is not valid.'
      }
    }
    if (Object.keys(nextErrors).length || !dbConnected) return { input: null, nextErrors }

    return {
      input: {
        name: name.trim(),
        path: folder.trim(),
        packageManager,
        script: customCommand ? null : script || null,
        command: command.trim(),
        port: portNumber,
        url: finalUrl,
        autoOpen
      },
      nextErrors
    }
  }

  const save = async (event: FormEvent): Promise<void> => {
    event.preventDefault()
    setFormError(null)
    if (!dbConnected) {
      setFormError('Storage is offline. Reconnect before saving changes.')
      return
    }
    const { input, nextErrors } = validate()
    setErrors(nextErrors)
    if (!input) return

    setSaving(true)
    try {
      const saved =
        mode === 'edit' && project
          ? await api.projects.update(project.id, input)
          : await api.projects.create(input)
      addToast({
        kind: 'success',
        message: mode === 'edit' ? `${saved.name} updated` : `${saved.name} added`,
        detail:
          mode === 'edit'
            ? 'Changes apply the next time this project starts.'
            : undefined
      })
      onSaved(saved)
    } catch (error) {
      const message = cleanErrorMessage(error)
      setFormError(message)
      addToast({ kind: 'error', message: 'Could not save the project', detail: message })
    } finally {
      setSaving(false)
    }
  }

  const remove = async (): Promise<void> => {
    if (!project) return
    setRemoving(true)
    try {
      await api.projects.remove(project.id)
      addToast({ kind: 'info', message: `${project.name} removed`, detail: 'The folder was left untouched.' })
      onRemoved(project)
    } catch (error) {
      const message = cleanErrorMessage(error)
      addToast({ kind: 'error', message: 'Could not remove the project', detail: message })
      setRemoving(false)
      setConfirmRemove(false)
    }
  }

  return (
    <div className="flex h-full min-h-0 flex-col">
      <SheetHeader
        title={mode === 'edit' ? 'Edit project' : 'Add project'}
        subtitle={mode === 'edit' ? 'Changes apply on next start' : 'Local Node project'}
        onBack={onBack}
      />

      <form className="flex min-h-0 flex-1 flex-col" onSubmit={save}>
        <div className="min-h-0 flex-1 overflow-y-auto px-3.5 py-3.5">
          {!dbConnected ? (
            <div className="mb-3 rounded-ctl border border-fault/25 bg-fault/[0.07] px-2.5 py-2 text-[11px] leading-[1.5] text-fault">
              Storage is offline. Reconnect from the panel before saving changes.
            </div>
          ) : null}

          <Field
            label="Project folder"
            htmlFor="project-folder"
            error={errors.folder ?? detectionError}
            hint={
              detectErrorHint(detectionError, detecting)
            }
          >
            <div className="flex items-center gap-1.5">
              <input
                id="project-folder"
                className="field min-w-0 flex-1 font-mono text-[11.5px]"
                value={folder}
                onChange={(event) => {
                  setFolder(event.target.value)
                  clearError('folder')
                  setDetection(null)
                  setDetectionError(null)
                }}
                onBlur={() => {
                  const target = folder.trim()
                  if (target && target !== detection?.folder) void runDetect(target)
                }}
                placeholder={platform === 'darwin' ? '/Users/you/Projects/my-app' : 'D:\\Projects\\my-app'}
                autoFocus
                spellCheck={false}
              />
              <button
                type="button"
                onClick={() => void browse()}
                disabled={detecting}
                className="inline-flex h-[34px] shrink-0 items-center gap-1.5 rounded-ctl border border-rule-strong bg-well px-3 text-[12px] font-medium text-fg-2 transition-colors hover:border-accent hover:text-accent disabled:opacity-45"
              >
                {detecting ? <Spinner size={11} /> : <FolderOpen size={12} strokeWidth={1.8} />}
                Browse
              </button>
            </div>
          </Field>

          {detection ? (
            <div className="mt-2.5 rounded-ctl border border-rule bg-well px-2.5 py-2">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-fg-2">
                {detection.framework ? (
                  <span className="font-medium text-fg/90">{detection.framework}</span>
                ) : null}
                <span className="text-fg-3">·</span>
                <span>{detection.packageManager}</span>
                <span className="text-fg-3">·</span>
                <span>{detection.script ?? 'no script'}</span>
                {detection.port ? (
                  <>
                    <span className="text-fg-3">·</span>
                    <span className="t-data text-accent">:{detection.port}</span>
                  </>
                ) : null}
              </div>
              {detection.portSource ? (
                <div className="mt-1 text-[11px] text-fg-3">Port from {detection.portSource}</div>
              ) : null}
              {detection.warnings.map((warning) => (
                <div key={warning} className="mt-1.5 text-[11px] leading-[1.45] text-accent">
                  {warning}
                </div>
              ))}
            </div>
          ) : null}

          <div className="mt-3.5">
            <Field label="Name" htmlFor="project-name" error={errors.name}>
              <input
                id="project-name"
                className="field"
                value={name}
                maxLength={60}
                onChange={(event) => {
                  nameTouched.current = true
                  setName(event.target.value)
                  clearError('name')
                }}
                placeholder="e.g. Bug Board"
                spellCheck={false}
              />
            </Field>
          </div>

          <div className="mt-3.5">
            <div className="mb-1.5 flex items-center justify-between">
              <SectionLabel>Launch</SectionLabel>
              <button
                type="button"
                onClick={() => {
                  clearError('command')
                  if (customCommand) {
                    setCustomCommand(false)
                    setCommand(script ? compose(packageManager, script) : '')
                  } else {
                    setCustomCommand(true)
                  }
                }}
                className="text-[11px] font-medium text-fg-2 underline decoration-rule-strong underline-offset-2 transition-colors hover:text-fg"
              >
                {customCommand ? 'Use a script' : 'Use a custom command'}
              </button>
            </div>

            {customCommand ? (
              <Field label="Command" htmlFor="project-command" error={errors.command}>
                <input
                  id="project-command"
                  className="field font-mono text-[11.5px]"
                  value={command}
                  onChange={(event) => {
                    setCommand(event.target.value)
                    clearError('command')
                  }}
                  placeholder="npm run dev"
                  spellCheck={false}
                />
              </Field>
            ) : (
              <div className="grid grid-cols-2 gap-2">
                <Field label="Package manager" htmlFor="project-pm">
                  <Select
                    id="project-pm"
                    value={packageManager}
                    onChange={(event) => changePackageManager(event.target.value as PackageManager)}
                  >
                    <option value="npm">npm</option>
                    <option value="pnpm">pnpm</option>
                    <option value="yarn">yarn</option>
                    <option value="bun">bun</option>
                  </Select>
                </Field>
                <Field label="Script" htmlFor="project-script">
                  <Select
                    id="project-script"
                    value={script}
                    onChange={(event) => changeScript(event.target.value)}
                  >
                    <option value="">Choose a script</option>
                    {Object.keys(scriptOptions).map((name) => (
                      <option key={name} value={name}>
                        {name}
                      </option>
                    ))}
                  </Select>
                </Field>
              </div>
            )}

            {!customCommand ? (
              <div className="mt-2 flex items-center gap-2 rounded-ctl border border-rule bg-well px-2.5 py-[7px]">
                <span className="t-micro text-fg-3">Runs</span>
                <span className="min-w-0 truncate font-mono text-[11px] text-fg-2">
                  {command || 'Choose a script'}
                </span>
              </div>
            ) : null}
            {errors.command ? (
              <div className="mt-1.5 text-[11px] leading-[1.45] text-fault">{errors.command}</div>
            ) : null}
          </div>

          <div className="mt-3.5 grid grid-cols-[76px_1fr] gap-2">
            <Field label="Port" htmlFor="project-port" error={errors.port}>
              <input
                id="project-port"
                className="field font-display text-[15px] font-semibold tabular-nums"
                inputMode="numeric"
                value={port}
                onChange={(event) => changePort(event.target.value)}
                placeholder="3000"
              />
            </Field>
            <Field
              label="Local URL"
              htmlFor="project-url"
              error={errors.url}
              hint={port ? 'Opened when the server answers on this port.' : 'Optional without a port.'}
            >
              <input
                id="project-url"
                className="field font-mono text-[11.5px]"
                value={url}
                onChange={(event) => {
                  urlTouched.current = true
                  setUrl(event.target.value)
                  clearError('url')
                }}
                placeholder="http://localhost:3000"
                spellCheck={false}
              />
            </Field>
          </div>

          <button
            type="button"
            role="switch"
            aria-checked={autoOpen}
            aria-label="Open the browser when the server is ready"
            disabled={!dbConnected}
            onClick={() => setAutoOpen(!autoOpen)}
            className="mt-3 flex w-full items-center justify-between gap-4 border-t border-rule pt-3 text-left transition-opacity disabled:opacity-45"
          >
            <div>
              <div className="text-[11.5px] font-medium text-fg">Open when ready</div>
              <div className="mt-0.5 text-[11px] text-fg-2">
                Send the local URL to the browser once the port answers.
              </div>
            </div>
            <SwitchVisual checked={autoOpen} />
          </button>

          {formError ? (
            <div className="mt-3 rounded-ctl border border-fault/25 bg-fault/[0.07] px-2.5 py-2 text-[11px] leading-[1.5] text-fault">
              {formError}
            </div>
          ) : null}

          {mode === 'edit' && project ? (
            <div className="mt-4 border-t border-rule pt-3">
              <button
                type="button"
                onClick={() => setConfirmRemove(true)}
                className="inline-flex h-[30px] items-center gap-1.5 rounded-ctl px-2 text-[12px] font-medium text-fg-2 transition-colors hover:bg-fault/10 hover:text-fault"
              >
                <Trash2 size={11.5} strokeWidth={1.8} />
                Remove from Gantry
              </button>
              <div className="mt-1 text-[11px] leading-[1.4] text-fg-3">
                Stops the server if it is running. Files on disk stay put.
              </div>
            </div>
          ) : null}
        </div>

        <div className="flex shrink-0 items-center gap-2 border-t border-rule p-3">
          <GhostButton type="button" onClick={onBack} disabled={saving}>
            Cancel
          </GhostButton>
          <PrimaryButton
            type="submit"
            disabled={saving || detecting || !dbConnected}
            className="ml-auto min-w-[116px]"
          >
            {saving ? <Spinner size={12} className="text-accent-ink" /> : null}
            {mode === 'edit' ? 'Save changes' : 'Add project'}
          </PrimaryButton>
        </div>
      </form>

      {confirmRemove && project ? (
        <ConfirmRemove
          project={project}
          removing={removing}
          onCancel={() => setConfirmRemove(false)}
          onConfirm={() => void remove()}
        />
      ) : null}
    </div>
  )
}

function detectErrorHint(error: string | null, detecting: boolean): string | null {
  if (detecting) return 'Reading package.json…'
  if (error) return null
  return 'Pick the folder that contains package.json.'
}
