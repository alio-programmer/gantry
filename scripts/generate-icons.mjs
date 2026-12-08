// Generates every raster brand asset from src/shared/glyph.json (mark geometry)
// and the colour tokens in src/renderer/src/styles.css, with no native deps:
//
//   build/icon.ico, build/icon.png, resources/icon.png      app + window icon
//   build/icon.icns                                         macOS app icon (Apple's icon grid)
//   resources/tray-{idle,live,starting,error}.ico           status-coloured tray icons
//   resources/tray-{idle,live,starting,error}[@2x].png      the same, for the macOS menu bar
//   build/appx/*                                            Microsoft Store tile set
//   store/listing/*                                         Store listing art
//   build/logo.svg, build/mark.svg                          vector masters
//
// Run with: npm run icons
import fs from 'node:fs'
import path from 'node:path'
import { encodeIcns, encodeIco, encodePng, rasterize, rect } from './lib/raster.mjs'
import { COLORS, ROOT, logoSvg, macAppIcon, platedIcon, serviceLine, tileMark } from './lib/brand.mjs'

const written = []

function save(relativePath, data) {
  const file = path.join(ROOT, relativePath)
  fs.mkdirSync(path.dirname(file), { recursive: true })
  fs.writeFileSync(file, data)
  written.push(relativePath)
}

const render = (width, height, shapes) =>
  encodePng(width, height, rasterize(width, height, shapes, width * height > 360_000 ? 3 : 4))

const SCALES = [100, 125, 150, 200, 400]
const AMBER_ON_LIGHT = [0xb8, 0x7a, 0x14] // the lamp, darkened so it holds on a light taskbar
// The brand's signature device: a service line (live, starting, idle, fault).
const LINE_STATES = [COLORS.live, COLORS.amber, COLORS.dust, COLORS.fault]

// ── 1. App and window icon ────────────────────────────────────────────────
{
  const sizes = [16, 24, 32, 48, 64, 128, 256]
  const images = sizes.map((size) => ({ size, png: render(size, size, platedIcon(size)) }))
  const largest = images[images.length - 1].png
  save('build/icon.ico', encodeIco(images))
  save('build/icon.png', largest)
  save('resources/icon.png', largest)
}

// ── 1b. macOS app icon ────────────────────────────────────────────────────
{
  const sizes = [16, 32, 64, 128, 256, 512, 1024]
  const images = sizes.map((size) => ({ size, png: render(size, size, macAppIcon(size)) }))
  save('build/icon.icns', encodeIcns(images))
}

// ── 2. Tray icons: the lamp is the status light for the whole board ──────
{
  const lamps = {
    idle: COLORS.idle,
    live: COLORS.live,
    starting: COLORS.amber,
    error: COLORS.fault
  }
  for (const [name, lamp] of Object.entries(lamps)) {
    const images = [16, 20, 24, 32, 48].map((size) => ({
      size,
      png: render(size, size, platedIcon(size, { lamp }))
    }))
    save(`resources/tray-${name}.ico`, encodeIco(images))
    // The macOS menu bar takes PNG only: 16pt, with an @2x file that nativeImage finds by name.
    // Kept plated and coloured rather than a monochrome template image, because the lamp's colour
    // is the board's state and the plate keeps the bone mark legible on a light menu bar.
    save(`resources/tray-${name}.png`, images.find((image) => image.size === 16).png)
    save(`resources/tray-${name}@2x.png`, images.find((image) => image.size === 32).png)
  }
}

// ── 3. Microsoft Store tile set (build/appx) ──────────────────────────────
// Tiles are transparent marks; the manifest BackgroundColor supplies the plate.
function withScales(name, width, height, build, scales = SCALES) {
  save(`build/appx/${name}.png`, render(width, height, build(width, height)))
  for (const scale of scales) {
    const w = Math.round((width * scale) / 100)
    const h = Math.round((height * scale) / 100)
    save(`build/appx/${name}.scale-${scale}.png`, render(w, h, build(w, h)))
  }
}

const markOnly = (frac) => (w, h) => tileMark(w, h, { frac })
const markWithLine =
  ({ frac, lift, lineY, lineWidth }) =>
  (w, h) => [
    ...tileMark(w, h, { frac, dy: -h * lift }),
    ...serviceLine(
      (w - w * lineWidth) / 2,
      h * lineY,
      w * lineWidth,
      Math.max(2, Math.round(h * 0.02)),
      LINE_STATES,
      Math.max(2, Math.round(h * 0.014))
    )
  ]

withScales('StoreLogo', 50, 50, (w, h) => platedIcon(Math.min(w, h)))
withScales('Square44x44Logo', 44, 44, markOnly(0.7))
withScales('Square150x150Logo', 150, 150, markOnly(0.52))
withScales('SmallTile', 71, 71, markOnly(0.6))
withScales(
  'Wide310x150Logo',
  310,
  150,
  markWithLine({ frac: 0.5, lift: 0.07, lineY: 0.84, lineWidth: 0.36 })
)
withScales(
  'LargeTile',
  310,
  310,
  markWithLine({ frac: 0.46, lift: 0.05, lineY: 0.83, lineWidth: 0.38 })
)
withScales(
  'SplashScreen',
  620,
  300,
  markWithLine({ frac: 0.34, lift: 0.06, lineY: 0.8, lineWidth: 0.26 }),
  [100, 125, 150, 200]
)

// Taskbar / title-bar / Start-list icons at exact sizes, in three forms:
// on the tile plate, unplated (dark theme), and unplated for light themes.
for (const size of [16, 24, 32, 48, 256]) {
  const base = `Square44x44Logo.targetsize-${size}`
  save(`build/appx/${base}.png`, render(size, size, tileMark(size, size, { frac: 0.7 })))
  save(`build/appx/${base}_altform-unplated.png`, render(size, size, tileMark(size, size, { frac: 0.88 })))
  save(
    `build/appx/${base}_altform-lightunplated.png`,
    render(size, size, tileMark(size, size, { frac: 0.88, frame: COLORS.canvas, lamp: AMBER_ON_LIGHT }))
  )
}

// ── 4. Store listing art ──────────────────────────────────────────────────
save('store/listing/app-icon-300x300.png', render(300, 300, platedIcon(300)))
{
  const S = 1080
  save(
    'store/listing/box-art-1080x1080.png',
    render(S, S, [
      rect(0, 0, S, S, 0, { color: COLORS.canvas }),
      rect(36, 36, S - 72, S - 72, 0, { color: COLORS.bone, alpha: 0.16 }),
      rect(37, 37, S - 74, S - 74, 0, { color: COLORS.canvas }),
      ...tileMark(S, S, { frac: 0.4, dy: -S * 0.04 }),
      ...serviceLine(S * 0.3, S * 0.77, S * 0.4, 8, LINE_STATES, 8)
    ])
  )
}

// ── 5. Vector masters ─────────────────────────────────────────────────────
save('build/logo.svg', logoSvg({ plate: true }))
save('build/mark.svg', logoSvg({ plate: false }))

console.log(`Generated ${written.length} brand assets:`)
for (const file of written) console.log('  ' + file)
