import { useRef, type ReactNode } from 'react'
import { ArrowUpRight, MoreHorizontal, Play, ScrollText, Square } from 'lucide-react'
import type { Project, Runtime } from '@shared/types'
import { formatDuration } from '../lib/format'
import { PathLabel } from './PathLabel'
import { cn, IconButton, Spinner } from './ui'

const STATUS_WORD: Record<Runtime['status'], string> = {
  stopped: 'Stopped',
  starting: 'Starting',
  running: 'Running',
  stopping: 'Stopping',
  error: 'Failed'
}

const STATUS_TONE: Record<Runtime['status'], string> = {
  stopped: 'text-fg-3',
  starting: 'text-accent',
  running: 'text-live',
  stopping: 'text-fg-2',
  error: 'text-fault'
}

/**
 * One service on the board. The port is the platform numeral (left rail), the
 * project name is the destination, status and uptime are the remarks.
 */
export function ProjectRow({
  project,
  runtime,
  now,
  busy,
  disabled,
  menuOpen,
  onStart,
  onStop,
  onOpen,
  onLogs,
  onMore
}: {
  project: Project
  runtime?: Runtime
  now: number
  busy: boolean
  disabled: boolean
  menuOpen: boolean
  onStart: (project: Project) => void
  onStop: (project: Project) => void
  onOpen: (project: Project) => void
  onLogs: (project: Project) => void
  onMore: (project: Project, anchor: DOMRect) => void
}) {
  const moreRef = useRef<HTMLButtonElement>(null)
  const status = runtime?.status ?? 'stopped'
  const alive = runtime?.alive ?? false
  const startedAt = runtime?.startedAt ?? null
  const error = runtime?.error ?? null
  const recentReady = runtime?.readyAt != null && now - runtime.readyAt < 1200
  const canOpen = status === 'running' && Boolean(project.url) && project.port != null
  const elapsed =
    startedAt && (status === 'running' || status === 'starting')
      ? formatDuration(Math.max(0, now - startedAt))
      : null

  let remarks: ReactNode
  if (status === 'error') {
    remarks = (
      <button
        type="button"
        onClick={() => onLogs(project)}
        title={error ?? undefined}
        className="app-no-drag group/error mt-[5px] block max-w-full text-left text-[11.5px] leading-[1.4] text-fault"
      >
        <span className="line-clamp-2 break-words">{error ?? 'Something went wrong.'}</span>
        <span className="font-semibold underline decoration-fault/40 underline-offset-2 transition-colors group-hover/error:decoration-fault">
          View logs
        </span>
      </button>
    )
  } else {
    remarks = (
      <PathLabel path={project.path} className="mt-[5px] text-[11px] leading-[1.3] text-fg-3" />
    )
  }

  return (
    <div className="group relative flex min-h-[76px] items-start gap-3 border-b border-rule px-gutter py-[11px] transition-colors duration-100 hover:bg-wash">
      {/* Platform numeral: the port, and the only door to the running project. */}
      <button
        type="button"
        disabled={!canOpen}
        onClick={() => onOpen(project)}
        aria-label={
          project.port != null
            ? canOpen
              ? `Open ${project.name} at ${project.url}`
              : `Port ${project.port} for ${project.name}`
            : 'No port configured'
        }
        title={
          canOpen
            ? `Open ${project.url}`
            : project.port != null
              ? `Port ${project.port}`
              : 'No port configured'
        }
        className={cn(
          'app-no-drag group/port flex w-rail shrink-0 flex-col items-start gap-[5px] text-left transition-colors duration-100 disabled:cursor-default',
          canOpen
            ? 'text-accent hover:text-accent-hi'
            : status === 'starting'
              ? 'text-accent'
              : status === 'stopping'
                ? 'text-accent/50'
                : 'text-fg-3',
          recentReady && 'flap'
        )}
      >
        <span className={cn('t-numeral', status === 'starting' && 'lamp-pulse')}>
          {project.port != null ? project.port : '—'}
        </span>
        {canOpen ? (
          <span className="t-micro inline-flex items-center gap-0.5 text-[10px] tracking-[0.14em] group-hover/port:underline group-hover/port:underline-offset-2">
            Open
            <ArrowUpRight size={10} strokeWidth={2.4} aria-hidden="true" />
          </span>
        ) : null}
      </button>

      {/* Destination and remarks. */}
      <div className="min-w-0 flex-1">
        <div className="t-name truncate text-fg" title={project.name}>
          {project.name}
        </div>
        <div className="mt-[5px] flex min-w-0 items-center gap-1.5">
          <span
            className={cn(
              'relative flex h-[7px] w-[7px] shrink-0 items-center justify-center',
              status === 'starting' && 'status-ring'
            )}
          >
            <span
              className={cn(
                'block h-full w-full rounded-full transition-colors duration-300',
                status === 'running' && 'bg-live',
                status === 'starting' && 'bg-accent',
                status === 'stopping' && 'bg-accent/50',
                status === 'error' && 'bg-fault',
                status === 'stopped' && 'border border-fg/35 bg-transparent'
              )}
              aria-hidden="true"
            />
          </span>
          <span className={cn('t-status', STATUS_TONE[status])}>{STATUS_WORD[status]}</span>
          {elapsed ? <span className="t-status text-fg-3">{elapsed}</span> : null}
          {status === 'stopped' ? (
            <span
              className="min-w-0 truncate font-mono text-[10.5px] text-fg-3"
              title={project.command}
            >
              {project.command}
            </span>
          ) : null}
        </div>
        {remarks}
      </div>

      <div className="flex shrink-0 items-center gap-0.5 self-center">
        <IconButton
          label={
            alive
              ? `Stop ${project.name}`
              : status === 'error'
                ? `Retry ${project.name}`
                : `Start ${project.name}`
          }
          outlined
          disabled={busy || disabled}
          onClick={() => (alive ? onStop(project) : onStart(project))}
          className={cn(
            'h-[32px] w-[32px] text-fg',
            alive ? 'hover:border-fault hover:text-fault' : 'hover:border-accent hover:text-accent'
          )}
        >
          {busy ? (
            <Spinner size={13} />
          ) : alive ? (
            <Square size={12} strokeWidth={2.2} fill="currentColor" />
          ) : (
            <Play size={12} strokeWidth={2.2} fill="currentColor" className="ml-px" />
          )}
        </IconButton>
        <IconButton
          label={`View logs for ${project.name}`}
          onClick={() => onLogs(project)}
          className="h-[32px] w-[26px]"
        >
          <ScrollText size={14} strokeWidth={1.7} />
        </IconButton>
        <IconButton
          ref={moreRef}
          label={`More options for ${project.name}`}
          aria-haspopup="menu"
          aria-expanded={menuOpen}
          onClick={() => {
            if (moreRef.current) onMore(project, moreRef.current.getBoundingClientRect())
          }}
          className="h-[32px] w-[24px]"
        >
          <MoreHorizontal size={15} strokeWidth={1.8} />
        </IconButton>
      </div>
    </div>
  )
}
