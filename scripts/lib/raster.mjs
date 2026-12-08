// Dependency-free vector rasterizer + PNG/ICO encoders.
// Shapes are painted in order with the "over" operator and anti-aliased by
// supersampling, which is plenty for flat geometric marks and keeps the icon
// pipeline free of native image libraries.
import { deflateSync } from 'node:zlib'

const CRC_TABLE = (() => {
  const table = new Uint32Array(256)
  for (let n = 0; n < 256; n += 1) {
    let c = n
    for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
    table[n] = c >>> 0
  }
  return table
})()

function crc32(buffer) {
  let crc = 0xffffffff
  for (const byte of buffer) crc = CRC_TABLE[(crc ^ byte) & 0xff] ^ (crc >>> 8)
  return (crc ^ 0xffffffff) >>> 0
}

function pngChunk(type, data) {
  const typeBuffer = Buffer.from(type, 'ascii')
  const length = Buffer.alloc(4)
  length.writeUInt32BE(data.length, 0)
  const crc = Buffer.alloc(4)
  crc.writeUInt32BE(crc32(Buffer.concat([typeBuffer, data])), 0)
  return Buffer.concat([length, typeBuffer, data, crc])
}

export function encodePng(width, height, rgba) {
  const signature = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(width, 0)
  ihdr.writeUInt32BE(height, 4)
  ihdr[8] = 8 // bit depth
  ihdr[9] = 6 // RGBA
  const stride = width * 4
  const raw = Buffer.alloc((stride + 1) * height)
  for (let y = 0; y < height; y += 1) {
    raw[y * (stride + 1)] = 0
    rgba.copy(raw, y * (stride + 1) + 1, y * stride, y * stride + stride)
  }
  return Buffer.concat([
    signature,
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', deflateSync(raw, { level: 9 })),
    pngChunk('IEND', Buffer.alloc(0))
  ])
}

export function encodeIco(images) {
  const header = Buffer.alloc(6)
  header.writeUInt16LE(0, 0)
  header.writeUInt16LE(1, 2)
  header.writeUInt16LE(images.length, 4)

  let offset = 6 + images.length * 16
  const entries = []
  for (const image of images) {
    const entry = Buffer.alloc(16)
    entry[0] = image.size >= 256 ? 0 : image.size
    entry[1] = image.size >= 256 ? 0 : image.size
    entry.writeUInt16LE(1, 4)
    entry.writeUInt16LE(32, 6)
    entry.writeUInt32LE(image.png.length, 8)
    entry.writeUInt32LE(offset, 12)
    entries.push(entry)
    offset += image.png.length
  }
  return Buffer.concat([header, ...entries, ...images.map((image) => image.png)])
}

// Apple icon container. Every element type below takes PNG data (macOS 10.7+), so one PNG per
// pixel size fills both its 1x slot and the 2x slot of half its size.
const ICNS_TYPES = {
  16: ['icp4'],
  32: ['icp5', 'ic11'],
  64: ['ic12'],
  128: ['ic07'],
  256: ['ic08', 'ic13'],
  512: ['ic09', 'ic14'],
  1024: ['ic10']
}

export function encodeIcns(images) {
  const parts = []
  for (const image of images) {
    const types = ICNS_TYPES[image.size]
    if (!types) throw new Error(`.icns has no slot for a ${image.size}px image`)
    for (const type of types) {
      const element = Buffer.alloc(8)
      element.write(type, 0, 'ascii')
      element.writeUInt32BE(image.png.length + 8, 4)
      parts.push(element, image.png)
    }
  }
  const body = Buffer.concat(parts)
  const header = Buffer.alloc(8)
  header.write('icns', 0, 'ascii')
  header.writeUInt32BE(body.length + 8, 4)
  return Buffer.concat([header, body])
}

export const hex =(value) => [1, 3, 5].map((i) => parseInt(value.slice(i, i + 2), 16))

export function rect(x, y, w, h, radius = 0, paint = {}) {
  return {
    k: 'rect',
    x,
    y,
    w,
    h,
    r: Math.min(radius, w / 2, h / 2),
    color: paint.color,
    alpha: paint.alpha ?? 1,
    x0: x,
    y0: y,
    x1: x + w,
    y1: y + h
  }
}

export function circle(cx, cy, radius, paint = {}) {
  return {
    k: 'circle',
    cx,
    cy,
    r: radius,
    color: paint.color,
    alpha: paint.alpha ?? 1,
    x0: cx - radius,
    y0: cy - radius,
    x1: cx + radius,
    y1: cy + radius
  }
}

export function poly(points, paint = {}) {
  const xs = points.map((p) => p[0])
  const ys = points.map((p) => p[1])
  return {
    k: 'poly',
    points,
    color: paint.color,
    alpha: paint.alpha ?? 1,
    x0: Math.min(...xs),
    y0: Math.min(...ys),
    x1: Math.max(...xs),
    y1: Math.max(...ys)
  }
}

function inside(s, px, py) {
  if (px < s.x0 || px >= s.x1 || py < s.y0 || py >= s.y1) return false
  if (s.k === 'poly') {
    let hit = false
    const pts = s.points
    for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
      const [xi, yi] = pts[i]
      const [xj, yj] = pts[j]
      if (yi > py !== yj > py && px < ((xj - xi) * (py - yi)) / (yj - yi) + xi) hit = !hit
    }
    return hit
  }
  if (s.k === 'circle') {
    const dx = px - s.cx
    const dy = py - s.cy
    return dx * dx + dy * dy <= s.r * s.r
  }
  if (!s.r) return true
  const nx = Math.min(Math.max(px, s.x + s.r), s.x + s.w - s.r)
  const ny = Math.min(Math.max(py, s.y + s.r), s.y + s.h - s.r)
  const dx = px - nx
  const dy = py - ny
  return dx * dx + dy * dy <= s.r * s.r
}

/** Rasterize `shapes` (painted in array order) into a straight-alpha RGBA buffer. */
export function rasterize(width, height, shapes, ss = 4) {
  const out = Buffer.alloc(width * height * 4)
  const samples = ss * ss
  const candidates = new Array(shapes.length)
  for (let y = 0; y < height; y += 1) {
    const row = shapes.filter((s) => s.y1 > y && s.y0 < y + 1)
    if (row.length === 0) continue
    for (let x = 0; x < width; x += 1) {
      let count = 0
      for (const s of row) if (s.x1 > x && s.x0 < x + 1) candidates[count++] = s
      if (count === 0) continue

      let accR = 0
      let accG = 0
      let accB = 0
      let accA = 0
      for (let sy = 0; sy < ss; sy += 1) {
        const py = y + (sy + 0.5) / ss
        for (let sx = 0; sx < ss; sx += 1) {
          const px = x + (sx + 0.5) / ss
          let r = 0
          let g = 0
          let b = 0
          let a = 0
          for (let i = 0; i < count; i += 1) {
            const s = candidates[i]
            if (!inside(s, px, py)) continue
            const sa = s.alpha
            r = s.color[0] * sa + r * (1 - sa)
            g = s.color[1] * sa + g * (1 - sa)
            b = s.color[2] * sa + b * (1 - sa)
            a = sa + a * (1 - sa)
          }
          accR += r
          accG += g
          accB += b
          accA += a
        }
      }
      if (accA <= 0) continue
      const index = (y * width + x) * 4
      out[index] = Math.round(accR / accA)
      out[index + 1] = Math.round(accG / accA)
      out[index + 2] = Math.round(accB / accA)
      out[index + 3] = Math.round((accA / samples) * 255)
    }
  }
  return out
}

/** Alpha-composite `src` (RGBA, sw x sh) onto `dst` (RGBA, dw wide) at (x, y), nearest-neighbour scaled. */
export function blit(dst, dw, src, sw, sh, x, y, scale = 1) {
  for (let sy = 0; sy < sh * scale; sy += 1) {
    for (let sx = 0; sx < sw * scale; sx += 1) {
      const si = (Math.floor(sy / scale) * sw + Math.floor(sx / scale)) * 4
      const a = src[si + 3] / 255
      if (a === 0) continue
      const di = ((y + sy) * dw + (x + sx)) * 4
      const da = dst[di + 3] / 255
      const outA = a + da * (1 - a)
      for (let c = 0; c < 3; c += 1) {
        dst[di + c] = Math.round((src[si + c] * a + dst[di + c] * da * (1 - a)) / outA)
      }
      dst[di + 3] = Math.round(outA * 255)
    }
  }
}

export function fill(buffer, color) {
  for (let i = 0; i < buffer.length; i += 4) {
    buffer[i] = color[0]
    buffer[i + 1] = color[1]
    buffer[i + 2] = color[2]
    buffer[i + 3] = 255
  }
}
