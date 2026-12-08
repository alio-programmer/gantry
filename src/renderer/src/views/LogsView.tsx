import { useEffect, useRef, useState } from 'react'
import {
  ArrowDown,
  ArrowUpRight,
  Copy,
  Play,
  Square,
  SquareTerminal,
  Trash2
} from 'lucide-react'
import type { LogLine, Project, Runtime } from '@shared/types'
import { formatDuration, statusLabel } from '../lib/format'
import { cn, GhostButton, IconButton, SheetHeader, Spinner } from '../components/ui'

export function LogsView({
  project,
  runtime,
  logs,
  loading,
  now,
  busy,
  onBack,
  onOpen,
  onStart,
  onStop,
  onCopy,
  onClear
}: {
  project: Project
  runtime?: Runtime
  logs: LogLine[] | null
  loading: boolean
  now: number
  busy: boolean
  onBack: () => void
  onOpen: () => void
  onStart: () => void
  onStop: () => void
  onCopy: () => void
  onClear: () => void
}) {
  const scrollRef = useRef<HTMLDivElement>(null)
  const [atBottom, setAtBottom] = useState(true)
  const status = runtime?.status ?? 'stopped'
  const alive = runtime?.alive ?? false
  const startedAt = runtime?.startedAt ?? null
  const canOpen = status === 'running' && Boolean(project.url) && project.port != null

  useEffect(() => {
    const element = scrollRef.current
    if (!element || !atBottom) return
    element.scrollTop = element.scrollHeight
  }, [logs, atBottom, loading])

  const onScroll = (): void => {
    const element = scrollRef.current
    if (!element) return
    setAtBottom(element.scrollHeight - element.scrollTop - element.clientHeight < 26)
  }

  const jumpToLatest = (): void => {
    const element = scrollRef.current
    if (!element) return
    element.scrollTop = element.scrollHeight
    setAtBottom(true)
  }

  const statusTone =
    status === 'running'
      ? 'text-live'
      : status === 'starting' || status === 'stopping'
        ? 'text-accent'
        : status === 'error'
          ? 'text-fault'
          : 'text-fg-2'

  return (
    <div className="sheet-enter flex h-full min-h-0 flex-col">
      <SheetHeader
        title="Logs"
        subtitle={project.name}
        onBack={onBack}
        right={
          <>
            <div className="mr-1 flex items-center gap-1.5">
              <span
                className={cn(
                  'h-[6px] w-[6px] rounded-full',
                  status === 'running'
                    ? 'bg-live'
                    : status === 'starting' || status === 'stopping'
                      ? 'bg-accent'
                      : status === 'error'
                        ? 'bg-fault'
                        : 'border border-fg/25'
                )}
              />
              <span className={cn('t-status', statusTone)}>
                {statusLabel(status)}
                {status === 'running' && startedAt
                  ? ` · ${formatDuration(Math.max(0, now - startedAt))}`
                  : ''}
              </span>
            </div>
            <IconButton
              label={alive ? `Stop ${project.name}` : `Start ${project.name}`}
              outlined
              disabled={busy}
              onClick={() => (alive ? onStop() : onStart())}
            >
              {busy ? (
                <Spinner size={12} />
              ) : alive ? (
                <Square size={10.5} strokeWidth={2.2} fill="currentColor" />
              ) : (
                <Play size={10.5} strokeWidth={2.2} fill="currentColor" className="ml-px" />
              )}
            </IconButton>
          </>
        }
      />

      <div className="flex h-[38px] shrink-0 items-center gap-2 border-b border-rule px-3.5">
        <span className="t-micro shrink-0 text-fg-3">
          Cmd
        </span>
        <span className="min-w-0 flex-1 truncate font-mono text-[11px] text-fg-2" title={project.command}>
          {project.command}
        </span>
        {canOpen ? (
          <button
            type="button"
            onClick={onOpen}
            aria-label={`Open ${project.name} at ${project.url}`}
            className="t-data inline-flex h-[26px] shrink-0 items-center gap-1 rounded-ctl px-1.5 text-accent transition-colors hover:bg-accent/10"
          >
            :{project.port}
            <ArrowUpRight size={9.5} strokeWidth={2} />
          </button>
        ) : (
          <span className="t-data shrink-0 text-fg-3">
            {project.port != null ? `:${project.port}` : ''}
          </span>
        )}
      </div>

      <div className="relative min-h-0 flex-1">
        <div
          ref={scrollRef}
          onScroll={onScroll}
          className="log-surface h-full select-text overflow-y-auto px-3 py-[10px]"
        >
          {loading ? (
            <div className="flex h-full items-center justify-center gap-2 text-[10.5px] text-fg-2">
              <Spinner />
              Reading logs…
            </div>
          ) : logs && logs.length > 0 ? (
            <div className="space-y-[2px] pb-2">
              {logs.map((line) => (
                <div
                  key={line.seq}
                  className={cn(
                    'whitespace-pre-wrap break-words',
                    line.stream === 'system'
                      ? 'py-[2px] font-display text-[12px] font-medium tracking-[0.03em] text-accent'
                      : 'font-mono text-[11px] leading-[1.6] text-fg/85'
                  )}
                >
                  {line.stream === 'system' ? `› ${line.text}` : line.text || '\u00A0'}
                </div>
              ))}
            </div>
          ) : (
            <div className="flex h-full flex-col items-center justify-center px-8 text-center">
              <SquareTerminal size={27} strokeWidth={1.2} className="text-fg-3/55" />
              <div className="mt-2 text-[11.5px] font-medium text-fg/85">No output yet</div>
              <div className="mt-1 text-[11px] leading-[1.5] text-fg-2">
                Start {project.name} to see its command output here.
              </div>
            </div>
          )}
        </div>

        {!atBottom && logs && logs.length > 0 && !loading ? (
          <button
            type="button"
            onClick={jumpToLatest}
            className="absolute bottom-2.5 right-2.5 inline-flex h-[26px] items-center gap-1 rounded-ctl border border-rule-strong bg-elevated px-2 text-[11px] font-medium text-fg-2 transition-colors hover:text-fg"
          >
            <ArrowDown size={10} strokeWidth={2} />
            Latest
          </button>
        ) : null}
      </div>

      <div className="flex h-[42px] shrink-0 items-center justify-between border-t border-rule px-2.5">
        <div className="flex items-center gap-1.5 text-[11px] text-fg-3">
          <span
            className={cn(
              'h-[5px] w-[5px] rounded-full',
              atBottom && logs && logs.length ? 'bg-live/80' : 'bg-fg/20'
            )}
          />
          {atBottom ? 'Following output' : 'Scrolled back'}
        </div>
        <div className="flex items-center gap-0.5">
          <GhostButton
            type="button"
            onClick={onCopy}
            disabled={!logs || logs.length === 0}
            className="h-[28px] px-2 text-[11px]"
            title="Copy all logs"
          >
            <Copy size={11} strokeWidth={1.8} />
            Copy
          </GhostButton>
          <GhostButton
            type="button"
            onClick={onClear}
            disabled={!logs || logs.length === 0}
            className="h-[28px] px-2 text-[11px]"
            title="Clear logs"
          >
            <Trash2 size={11} strokeWidth={1.8} />
            Clear
          </GhostButton>
        </div>
      </div>
    </div>
  )
}
