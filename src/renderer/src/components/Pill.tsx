import { ChevronDown } from 'lucide-react'
import type { Project, Runtime } from '@shared/types'
import { BoardCount } from './BoardCount'
import { Mark } from './Mark'
import { ServiceLine } from './ServiceLine'

/** The collapsed board: wordmark, the whole service line, and the live fraction. */
export function Pill({
  projects,
  runtimes,
  liveCount,
  onExpand
}: {
  projects: Project[]
  runtimes: Record<string, Runtime>
  liveCount: number
  onExpand: () => void
}) {
  const statuses = Object.values(runtimes)
  const startingCount = statuses.filter((runtime) => runtime.status === 'starting').length
  const errorCount = statuses.filter((runtime) => runtime.status === 'error').length
  const summary =
    projects.length === 0
      ? 'No projects'
      : `${liveCount} of ${projects.length} live${errorCount ? `, ${errorCount} failed` : ''}`

  return (
    <div className="panel-shell flex h-full w-full items-center overflow-hidden pl-1.5 pr-1">
      <div
        className="app-drag flex h-full shrink-0 cursor-grab items-center gap-2 pl-1.5 pr-3"
        title="Drag to move"
      >
        <Mark size={19} />
        <span className="t-wordmark text-[13px] text-fg">Gantry</span>
      </div>

      <button
        type="button"
        onClick={onExpand}
        aria-label={`Open the Gantry panel. ${summary}.`}
        title="Open panel"
        className="app-no-drag flex h-full min-w-0 flex-1 items-center gap-3 rounded-ctl px-1.5 transition-colors hover:bg-wash"
      >
        <ServiceLine projects={projects} runtimes={runtimes} className="min-w-0 flex-1" />
        <BoardCount
          compact
          total={projects.length}
          running={liveCount}
          starting={startingCount}
          errors={errorCount}
        />
        <ChevronDown size={14} className="shrink-0 text-fg-2" aria-hidden="true" />
      </button>
    </div>
  )
}
