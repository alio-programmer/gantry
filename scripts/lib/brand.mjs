// Gantry brand geometry and palette, shared by the icon generator and previews.
// Colours come from src/renderer/src/styles.css (:root) and the mark geometry
// from src/shared/glyph.json, so the UI and every shipped icon share one source.
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { hex, rect } from './raster.mjs'

const here = path.dirname(fileURLToPath(import.meta.url))
export const ROOT = path.resolve(here, '..', '..')

function readTokens() {
  const css = fs.readFileSync(path.join(ROOT, 'src/renderer/src/styles.css'), 'utf8')
  const block = css.match(/:root\s*{([\s\S]*?)\n}/)
  if (!block) throw new Error('Could not find the :root token block in styles.css')
  const tokens = {}
  for (const match of block[1].matchAll(/--([a-z0-9-]+):\s*(#[0-9a-fA-F]{6})\s*;/g)) {
    tokens[match[1]] = match[2]
  }
  return tokens
}

const tokens = readTokens()
const need = (name) => {
  if (!tokens[name]) throw new Error(`Missing token --${name} in styles.css`)
  return tokens[name]
}

export const HEX = {
  well: need('bg-well'),
  canvas: need('bg-canvas'),
  bone: need('text-primary'),
  stone: need('text-secondary'),
  dust: need('text-muted'),
  amber: need('accent-primary'),
  amberInk: need('accent-fg'),
  live: need('state-live'),
  fault: need('state-fault'),
  idle: need('state-idle')
}

export const COLORS = Object.fromEntries(Object.entries(HEX).map(([k, v]) => [k, hex(v)]))

export const GLYPH = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/shared/glyph.json'), 'utf8'))

/**
 * The mark as raster shapes, centred on (cx, cy) with the given visible width.
 * `snap` aligns every edge to the pixel grid, which keeps 16-48px icons crisp.
 * `split` cuts the split-flap slot through the left post; it is only drawn when
 * the mark is big enough (>= 56px) for the slot to read.
 */
export function glyphShapes({
  cx,
  cy,
  width,
  frame = COLORS.bone,
  lamp = COLORS.amber,
  snap = false,
  split = width >= 56
}) {
  const s = width / GLYPH.bounds.w
  const X = (x) => cx + (x - 50) * s
  const Y = (y) => cy + (y - 50) * s

  const place = (part, color) => {
    let x0 = X(part.x)
    let y0 = Y(part.y)
    let x1 = X(part.x + part.w)
    let y1 = Y(part.y + part.h)
    if (snap) {
      x0 = Math.round(x0)
      y0 = Math.round(y0)
      x1 = Math.max(x0 + 1, Math.round(x1))
      y1 = Math.max(y0 + 1, Math.round(y1))
    }
    return rect(x0, y0, x1 - x0, y1 - y0, 0, { color })
  }

  const shapes = []
  for (const part of GLYPH.frame) {
    if (part.split && !split) continue
    if (part.solid && split) continue
    shapes.push(place(part, frame))
  }
  shapes.push(place(GLYPH.lamp, lamp))
  return shapes
}

/** How much of a plated icon the mark fills, by pixel size (small icons need more). */
function plateFraction(size) {
  if (size <= 16) return 0.76
  if (size <= 24) return 0.72
  if (size <= 32) return 0.7
  if (size <= 48) return 0.68
  if (size <= 64) return 0.66
  return 0.62
}

/** App/tray icon: a dark, hairline-ruled plate carrying the mark. */
export function platedIcon(size, { lamp = COLORS.amber, rounded = 0.16 } = {}) {
  const shapes = []
  const inset = size >= 64 ? size * 0.015 : 0
  const span = size - inset * 2
  const radius = span * rounded
  const border = size >= 64 ? Math.max(1, size * 0.008) : 0
  if (border > 0) {
    shapes.push(rect(inset, inset, span, span, radius, { color: COLORS.bone, alpha: 0.22 }))
    shapes.push(
      rect(inset + border, inset + border, span - border * 2, span - border * 2, radius - border, {
        color: COLORS.canvas
      })
    )
  } else {
    shapes.push(rect(inset, inset, span, span, radius, { color: COLORS.canvas }))
  }
  shapes.push(
    ...glyphShapes({
      cx: size / 2,
      cy: size / 2,
      width: size * plateFraction(size),
      lamp,
      snap: size <= 48
    })
  )
  return shapes
}

/**
 * macOS app icon: the same plate and mark, placed on Apple's icon grid (an 824px plate on a
 * 1024px canvas, corners about 22% of the plate) so Gantry is the same size as every other app in
 * Finder, Launchpad and the disk-image window. The Windows icon fills its canvas edge to edge,
 * which would read about a fifth too large there. No baked shadow: the plate's hairline is the edge.
 */
export function macAppIcon(size, { lamp = COLORS.amber } = {}) {
  const span = size * (824 / 1024)
  const origin = (size - span) / 2
  const radius = span * 0.225
  const border = span >= 64 ? Math.max(1, span * 0.008) : 0
  const shapes = []
  if (border > 0) {
    shapes.push(rect(origin, origin, span, span, radius, { color: COLORS.bone, alpha: 0.22 }))
    shapes.push(
      rect(origin + border, origin + border, span - border * 2, span - border * 2, radius - border, {
        color: COLORS.canvas
      })
    )
  } else {
    shapes.push(rect(origin, origin, span, span, radius, { color: COLORS.canvas }))
  }
  shapes.push(
    ...glyphShapes({
      cx: size / 2,
      cy: size / 2,
      width: span * plateFraction(span),
      lamp,
      snap: size <= 48
    })
  )
  return shapes
}

/** Mark only, on a transparent canvas (Store tiles draw their own plate colour). */
export function tileMark(
  width,
  height,
  { frac = 0.5, lamp = COLORS.amber, frame = COLORS.bone, dy = 0 } = {}
) {
  const w = Math.min(width, height) * frac
  return glyphShapes({
    cx: width / 2,
    cy: height / 2 + dy,
    width: w,
    frame,
    lamp,
    snap: Math.min(width, height) <= 48
  })
}

/** The "service line": one segment per project, the brand's signature device. */
export function serviceLine(x, y, width, height, colors, gap) {
  const count = colors.length
  const segment = (width - gap * (count - 1)) / count
  return colors.map((color, i) => rect(x + i * (segment + gap), y, segment, height, 0, { color }))
}

/** Master vector logo (plate + mark) as SVG text. */
export function logoSvg({ plate = true } = {}) {
  const f = (n) => Number(n.toFixed(2))
  const box = (p) =>
    `<rect x="${f(p.x)}" y="${f(p.y)}" width="${f(p.w)}" height="${f(p.h)}"`
  const frame = GLYPH.frame
    .filter((p) => !p.solid)
    .map((p) => `    ${box(p)}/>`)
    .join('\n')
  const lamp = GLYPH.lamp
  const plateMarkup = plate
    ? `  <rect x="1" y="1" width="98" height="98" rx="16" fill="${HEX.canvas}" stroke="${HEX.bone}" stroke-opacity="0.22"/>\n`
    : ''
  // Inside the plate the mark fills the same fraction the raster icons use.
  const scale = plate ? (0.62 * 100) / GLYPH.bounds.w : 1
  const transform = plate ? ` transform="translate(50 50) scale(${f(scale)}) translate(-50 -50)"` : ''
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" role="img" aria-label="Gantry">
${plateMarkup}  <g fill="${HEX.bone}"${transform}>
${frame}
    ${box(lamp)} fill="${HEX.amber}"/>
  </g>
</svg>
`
}
