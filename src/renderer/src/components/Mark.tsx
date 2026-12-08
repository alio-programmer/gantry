import glyph from '@shared/glyph.json'
import { cn } from './ui'

/** The lamp is the status light. The header keeps it amber (brand); the tray icon follows board state. */
export type LampTone = 'accent' | 'live' | 'fault' | 'idle'

const LAMP: Record<LampTone, string> = {
  accent: 'var(--accent-primary)',
  live: 'var(--state-live)',
  fault: 'var(--state-fault)',
  idle: 'var(--state-idle)'
}

interface GlyphPart {
  part: string
  x: number
  y: number
  w: number
  h: number
  split?: boolean
  solid?: boolean
}

const { bounds, lamp } = glyph
const frame = glyph.frame as GlyphPart[]

/**
 * The Gantry mark: a squared G cut like a split-flap departure-board character,
 * with the crossbar as the lit lamp. Geometry lives in src/shared/glyph.json and
 * is shared with the icon generator, so the UI and the shipped icons cannot drift.
 */
export function Mark({
  size = 20,
  tone = 'accent',
  className
}: {
  size?: number
  tone?: LampTone
  className?: string
}) {
  // The split-flap slot only reads once the mark is large enough.
  const split = size >= 28
  return (
    <svg
      width={size}
      height={size}
      viewBox={`${bounds.x} ${bounds.y} ${bounds.w} ${bounds.h}`}
      preserveAspectRatio="xMidYMid meet"
      fill="none"
      aria-hidden="true"
      shapeRendering={size < 48 ? 'crispEdges' : 'geometricPrecision'}
      className={cn('shrink-0', className)}
    >
      <g fill="var(--text-primary)">
        {frame
          .filter((part) => (split ? !part.solid : !part.split))
          .map((part) => (
            <rect key={part.part} x={part.x} y={part.y} width={part.w} height={part.h} />
          ))}
      </g>
      <rect x={lamp.x} y={lamp.y} width={lamp.w} height={lamp.h} fill={LAMP[tone]} />
    </svg>
  )
}
