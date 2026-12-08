import type { Project, Runtime } from '@shared/types'
import { cn } from './ui'

function segmentClass(status: Runtime['status'] | undefined): string {
  switch (status) {
    case 'running':
      return 'bg-live'
    case 'starting':
      return 'bg-accent lamp-pulse'
    case 'stopping':
      return 'bg-accent/45'
    case 'error':
      return 'bg-fault'
    default:
      return 'bg-fg/[0.12]'
  }
}

/** The signature device: one segment per project, so the whole board reads before a row does. */
export function ServiceLine({
  projects,
  runtimes,
  className
}: {
  projects: Project[]
  runtimes: Record<string, Runtime>
  className?: string
}) {
  return (
    <div
      className={cn('flex h-[3px] w-full items-stretch gap-[2px] overflow-hidden', className)}
      aria-hidden="true"
    >
      {projects.length === 0 ? (
        <span className="flex-1 bg-fg/[0.08]" />
      ) : (
        projects.map((project) => (
          <span
            key={project.id}
            className={cn(
              'min-w-[3px] flex-1 transition-colors duration-500',
              segmentClass(runtimes[project.id]?.status)
            )}
          />
        ))
      )}
    </div>
  )
}
