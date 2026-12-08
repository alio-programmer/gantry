/**
 * LED power-on for the hero board (DESIGN.md §6). The panel's footprint is drawn as a dark matrix
 * of amber LEDs. On `run`, random LEDs flicker while the screenshot decodes, rows latch top row
 * first into an LED picture sampled from the screenshot itself, and `onLit` hands over to the CSS
 * that resolves the real image while the matrix fades. Canvas 2D only, no dependencies.
 */

const PITCH = 6; // CSS px between LED centres
const RADIUS = 1.55; // CSS px
const LEVELS = 6; // brightness steps of a lit LED: one batched fill per step
const UNLIT_ALPHA = 0.08;
const NOISE_MS = 380; // at least this long; it runs on while the screenshot decodes
const NOISE_DENSITY = 0.3; // share of LEDs lit at the height of the noise
const LATCH_MS = 360; // first row to last row
const FLASH_MS = 60; // a latching row burns brighter for this long, fading as it goes
const HOLD_MS = 110; // the finished LED picture holds before the screenshot resolves
const TICK_MS = 55; // the noise refreshes in steps, like a display controller
const MAX_NOISE_MS = 6000; // a screenshot slower than this is shown as it arrives, without LEDs
const MAX_RUN_MS = 8000; // real time, hidden or not, before the screenshot is shown regardless
// Luminance that maps to an unlit and to a fully lit LED. The panel's own surface is about 0.08.
const LUM_FLOOR = 0.1;
const LUM_CEIL = 0.46;
const TAU = Math.PI * 2;

/** 32-bit integer hash to [0, 1). Deterministic, so a frame always draws the same LEDs. */
function hash(n) {
  let h = Math.imul(n ^ (n >>> 16), 0x45d9f3b);
  h = Math.imul(h ^ (h >>> 16), 0x45d9f3b);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/**
 * @param {HTMLCanvasElement} canvas Laid over the image box. Its CSS `color` is the LED colour.
 * @param {HTMLImageElement} image The screenshot. Same origin, so its pixels can be read.
 * @param {{ width: number, height: number, panel: { left: number, top: number, right: number, bottom: number } }} source
 *   The image's intrinsic size and its opaque panel, in image pixels.
 */
export function createLedBoard(canvas, image, source) {
  const ctx = canvas.getContext('2d');
  let grid = null;
  let frame = 0;
  let stopped = false;
  let cleanup = () => {};

  /** Sizes the canvas to its box and paints the dark matrix. False when there is nothing to draw on. */
  function layout() {
    const box = canvas.getBoundingClientRect();
    if (!ctx || box.width < 1 || box.height < 1) return false;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(box.width * dpr);
    canvas.height = Math.round(box.height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const sx = box.width / source.width;
    const sy = box.height / source.height;
    const { left, top, right, bottom } = source.panel;
    const pw = (right - left) * sx;
    const ph = (bottom - top) * sy;
    const cols = Math.max(1, Math.floor(pw / PITCH));
    const rows = Math.max(1, Math.floor(ph / PITCH));
    // The grid sits centred in the panel; (gx, gy) is the top-left corner of the first LED's cell.
    const gx = left * sx + (pw - cols * PITCH) / 2;
    const gy = top * sy + (ph - rows * PITCH) / 2;
    const color = getComputedStyle(canvas).color;

    const unlit = document.createElement('canvas');
    unlit.width = canvas.width;
    unlit.height = canvas.height;
    const u = unlit.getContext('2d');
    u.setTransform(dpr, 0, 0, dpr, 0, 0);
    u.fillStyle = color;
    u.globalAlpha = UNLIT_ALPHA;
    u.beginPath();
    for (let r = 0; r < rows; r += 1) {
      const y = gy + (r + 0.5) * PITCH;
      for (let c = 0; c < cols; c += 1) {
        const x = gx + (c + 0.5) * PITCH;
        u.moveTo(x + RADIUS, y);
        u.arc(x, y, RADIUS, 0, TAU);
      }
    }
    u.fill();

    grid = { width: box.width, height: box.height, sx, sy, cols, rows, gx, gy, color, unlit };
    ctx.clearRect(0, 0, box.width, box.height);
    ctx.drawImage(unlit, 0, 0, box.width, box.height);
    return true;
  }

  /** The LED picture: one brightness level per LED, from the screenshot's luminance in that cell. */
  function sample() {
    const { cols, rows, gx, gy, sx, sy } = grid;
    const cells = document.createElement('canvas');
    cells.width = cols;
    cells.height = rows;
    const g = cells.getContext('2d', { willReadFrequently: true });
    g.imageSmoothingQuality = 'high';
    const kx = image.naturalWidth / source.width;
    const ky = image.naturalHeight / source.height;
    g.drawImage(
      image,
      (gx / sx) * kx,
      (gy / sy) * ky,
      ((cols * PITCH) / sx) * kx,
      ((rows * PITCH) / sy) * ky,
      0,
      0,
      cols,
      rows,
    );
    const data = g.getImageData(0, 0, cols, rows).data;
    const levels = new Uint8Array(cols * rows);
    for (let i = 0; i < levels.length; i += 1) {
      const o = i * 4;
      const lum = (0.2126 * data[o] + 0.7152 * data[o + 1] + 0.0722 * data[o + 2]) / 255;
      const v = Math.min(1, Math.max(0, (lum - LUM_FLOOR) / (LUM_CEIL - LUM_FLOOR)));
      levels[i] = Math.round(v ** 0.8 * LEVELS);
    }
    return levels;
  }

  function draw(elapsed, picture, latchAt) {
    const { width, height, cols, rows, gx, gy, color, unlit } = grid;
    ctx.clearRect(0, 0, width, height);
    ctx.drawImage(unlit, 0, 0, width, height);

    const paths = [];
    for (let l = 0; l <= LEVELS; l += 1) paths.push(new Path2D());
    const tick = Math.floor(elapsed / TICK_MS);
    const density = NOISE_DENSITY * Math.min(1, elapsed / NOISE_MS);

    for (let r = 0; r < rows; r += 1) {
      const rowAt = latchAt < 0 ? Infinity : latchAt + (rows > 1 ? (r / (rows - 1)) * LATCH_MS : 0);
      const since = elapsed - rowAt;
      const y = gy + (r + 0.5) * PITCH;
      for (let c = 0; c < cols; c += 1) {
        const i = r * cols + c;
        let level = 0;
        if (since >= 0) {
          // Latched: the LED picture, with a short bright front as the row locks.
          const flash = since < FLASH_MS ? Math.round(2 * (1 - since / FLASH_MS)) : 0;
          level = Math.min(LEVELS, picture[i] + flash);
        } else if (hash(i * 7919 + tick * 104729) < density) {
          // Noise: mostly dim LEDs, a few bright ones.
          level = Math.min(LEVELS, 1 + Math.floor(hash(i * 3571 + tick * 8191) ** 2 * LEVELS));
        }
        if (level > 0) {
          const x = gx + (c + 0.5) * PITCH;
          paths[level].moveTo(x + RADIUS, y);
          paths[level].arc(x, y, RADIUS, 0, TAU);
        }
      }
    }

    ctx.fillStyle = color;
    for (let l = 1; l <= LEVELS; l += 1) {
      ctx.globalAlpha = l / LEVELS;
      ctx.fill(paths[l]);
    }
    ctx.globalAlpha = 1;
  }

  /** Plays the power-on once. Calls `onLit` when the screenshot should resolve over the LEDs. */
  function run(onLit) {
    if (!grid && !layout()) {
      onLit();
      return;
    }
    let picture = null;
    let failed = false;
    let latchAt = -1;
    let handedOver = false;
    let backstop = 0;

    // Wall-clock time that stands still while the tab is hidden: a background tab sees the
    // power-on when it comes back, and a browser that throttles frames still finishes on time.
    const startedAt = performance.now();
    let hiddenAt = document.hidden ? startedAt : 0;
    let hiddenTotal = 0;
    const onVisibility = () => {
      const now = performance.now();
      if (document.hidden) {
        if (!hiddenAt) hiddenAt = now;
      } else if (hiddenAt) {
        hiddenTotal += now - hiddenAt;
        hiddenAt = 0;
      }
    };
    const clock = () => (hiddenAt || performance.now()) - startedAt - hiddenTotal;

    const handOver = () => {
      if (handedOver) return;
      handedOver = true;
      cleanup();
      onLit();
    };
    cleanup = () => {
      document.removeEventListener('visibilitychange', onVisibility);
      window.clearTimeout(backstop);
    };
    document.addEventListener('visibilitychange', onVisibility);
    // Whatever the browser does with frames or visibility, the screenshot is never held back longer.
    backstop = window.setTimeout(handOver, MAX_RUN_MS);

    // `complete` is also true for a broken image, which has no width.
    const loaded = image.complete
      ? (image.naturalWidth > 0 ? Promise.resolve() : Promise.reject(new Error('Broken image')))
      : new Promise((resolve, reject) => {
        image.addEventListener('load', resolve, { once: true });
        image.addEventListener('error', reject, { once: true });
      });
    loaded
      .then(() => (image.decode ? image.decode().catch(() => {}) : undefined))
      .then(() => {
        if (!stopped && !handedOver) picture = sample();
      })
      .catch(() => {
        failed = true;
      });

    const step = () => {
      if (stopped || handedOver) return;
      const elapsed = clock();
      if (failed || (latchAt < 0 && elapsed >= MAX_NOISE_MS)) {
        handOver();
        return;
      }
      if (latchAt < 0 && picture && elapsed >= NOISE_MS) latchAt = elapsed;
      draw(elapsed, picture, latchAt);
      // The finished picture stays on the canvas while the CSS fades it out.
      if (latchAt >= 0 && elapsed >= latchAt + LATCH_MS + HOLD_MS) {
        handOver();
        return;
      }
      frame = window.requestAnimationFrame(step);
    };
    frame = window.requestAnimationFrame(step);
  }

  function stop() {
    stopped = true;
    window.cancelAnimationFrame(frame);
    cleanup();
  }

  return { layout, run, stop };
}
