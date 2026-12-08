import { cn } from './ui'
import { padCount } from '../lib/format'

/**
 * The header's focal numeral: how many services are live, as a departure-board
 * fraction (02/04). Colour carries state; the label carries it in words too.
 */
export function BoardCount({
  total,
  running,
  starting,
  errors,
  compact = false,
  className
}: {
  total: number
  running: number
  starting: number
  errors: number
  compact?: boolean
  className?: string
}) {
  if (total === 0) return null

  const lead = running > 0 ? running : starting
  const tone = running > 0 ? 'text-live' : starting > 0 ? 'text-accent' : 'text-fg-3'
  const label = running > 0 ? 'Live' : starting > 0 ? 'Starting' : 'Idle'
  const summary = [
    `${running} of ${total} live`,
    starting > 0 ? `${starting} starting` : null,
    errors > 0 ? `${errors} failed` : null
  ]
    .filter(Boolean)
    .join(', ')

  return (
    <div
      role="status"
      aria-label={summary}
      className={cn('flex items-baseline gap-2.5 whitespace-nowrap', className)}
    >
      {errors > 0 ? <span className="t-micro text-fault">{errors} failed</span> : null}
      <span className="flex items-baseline gap-1">
        <span className={cn('t-count', compact && 'text-[18px]', tone)}>{padCount(lead)}</span>
        <span className="t-data text-fg-3">/{padCount(total)}</span>
        <span className={cn('t-micro ml-0.5', tone)}>{label}</span>
      </span>
    </div>
  )
}
