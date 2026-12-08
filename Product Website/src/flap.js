// Split-flap engine.
//
// The real text stays in the page (selectable, read by screen readers, kept in layout). While it
// flips, it is transparent and an aria-hidden overlay of flap cells sits exactly on top of each
// character: each cell is measured from the text itself, so kerning and line breaks match. When the
// last cell lands, the overlay fades out and the text fades back in.
//
// A cell has four layers, like a real flap module: the static top and bottom halves, the leaf that
// falls (the old character's top half) and the leaf that lands (the new character's bottom half).

const UPPER = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const LOWER = 'abcdefghijklmnopqrstuvwxyz';
const DIGITS = '0123456789';

// A real board keeps its case: lower case flips through lower case, capitals through capitals.
function poolFor(character, pool) {
  if (pool === 'digits' || /\d/.test(character)) return DIGITS;
  return character === character.toLowerCase() ? LOWER : UPPER;
}
const PARTS = ['top', 'bottom', 'leafTop', 'leafBottom'];

export function motionAllowed() {
  return (
    typeof window !== 'undefined'
    && document.documentElement.classList.contains('motion')
    && !window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

// The leaf accelerates as it falls and settles as it lands. No bounce.
const fall = (t) => t * t * t;
const land = (t) => 1 - ((1 - t) ** 3);
const randomInt = (min, max) => min + Math.floor(Math.random() * (max - min + 1));

// One animation loop shared by every board on the page.
const runs = new Set();
let frame = 0;
function loop(now) {
  frame = 0;
  runs.forEach((run) => {
    if (run.update(now)) runs.delete(run);
  });
  if (runs.size) frame = requestAnimationFrame(loop);
}
function schedule(run) {
  runs.add(run);
  if (!frame) frame = requestAnimationFrame(loop);
}

// Scrambles only use characters close in width to the final one, so a narrow "i" never flips
// through a wide "M" and the word keeps its shape while it settles.
const widthTables = new Map();
function widthOf(font, character) {
  let table = widthTables.get(font);
  if (!table) {
    const context = document.createElement('canvas').getContext('2d');
    context.font = font;
    table = { context, widths: new Map() };
    widthTables.set(font, table);
  }
  if (!table.widths.has(character)) table.widths.set(character, table.context.measureText(character).width);
  return table.widths.get(character);
}

function similarCharacters(character, font, pool) {
  const target = widthOf(font, character);
  const ranked = [...pool]
    .filter((candidate) => candidate !== character)
    .map((candidate) => [candidate, Math.abs(widthOf(font, candidate) - target)])
    .sort((a, b) => a[1] - b[1]);
  const tolerance = Math.max(target * 0.2, 1);
  const close = ranked.filter(([, gap]) => gap <= tolerance).map(([candidate]) => candidate);
  return close.length >= 3 ? close : ranked.slice(0, 5).map(([candidate]) => candidate);
}

function pickDifferent(list, previous) {
  if (list.length === 1) return list[0];
  let choice = previous;
  while (choice === previous) choice = list[Math.floor(Math.random() * list.length)];
  return choice;
}

function makeCell(layer, box, word) {
  const cell = document.createElement('span');
  cell.className = word ? 'flap flap--word' : 'flap';
  cell.style.left = `${box.x}px`;
  cell.style.top = `${box.y}px`;
  cell.style.width = `${box.w}px`;
  cell.style.height = `${box.h}px`;
  cell.style.lineHeight = `${box.h}px`;
  cell.style.perspective = `${Math.round(box.h * 5)}px`;
  const parts = {};
  PARTS.forEach((part) => {
    const span = document.createElement('span');
    span.className = `flap__${part}`;
    cell.appendChild(span);
    parts[part] = span;
  });
  layer.appendChild(cell);
  return parts;
}

function createCell(layer, box, sequence, start, durations, word = false) {
  const parts = makeCell(layer, box, word);
  parts.top.textContent = sequence[0];
  parts.bottom.textContent = sequence[0];
  return { parts, sequence, start, durations, step: -1, done: false };
}

function settle(cell) {
  const last = cell.sequence[cell.sequence.length - 1];
  cell.parts.top.textContent = last;
  cell.parts.bottom.textContent = last;
  cell.parts.leafTop.style.visibility = 'hidden';
  cell.parts.leafBottom.style.visibility = 'hidden';
  cell.done = true;
}

function updateCell(cell, now) {
  if (cell.done) return true;
  if (now < cell.start) return false;

  let elapsed = now - cell.start;
  let step = 0;
  while (step < cell.durations.length && elapsed >= cell.durations[step]) {
    elapsed -= cell.durations[step];
    step += 1;
  }
  if (step >= cell.durations.length) {
    settle(cell);
    return true;
  }

  const { parts, sequence } = cell;
  if (cell.step !== step) {
    cell.step = step;
    const from = sequence[step];
    const to = sequence[step + 1];
    parts.top.textContent = to;
    parts.bottom.textContent = from;
    parts.leafTop.textContent = from;
    parts.leafBottom.textContent = to;
  }

  const progress = elapsed / cell.durations[step];
  if (progress < 0.5) {
    parts.leafTop.style.visibility = 'visible';
    parts.leafBottom.style.visibility = 'hidden';
    parts.leafTop.style.transform = `rotateX(${(-90 * fall(progress * 2)).toFixed(2)}deg)`;
  } else {
    parts.leafTop.style.visibility = 'hidden';
    parts.leafBottom.style.visibility = 'visible';
    parts.leafBottom.style.transform = `rotateX(${(90 * (1 - land((progress - 0.5) * 2))).toFixed(2)}deg)`;
  }
  return false;
}

/**
 * Flips the first text node of `element` into place.
 * mode "chars": one cell per character. mode "word": one cell for the whole text, flipping through
 * `alternates` first, like a destination module that carries whole names.
 */
export function runFlap(element, options = {}) {
  const {
    mode = 'chars',
    pool = 'letters',
    delay = 0,
    stagger = 18,
    flips = [2, 5],
    flipMs = 64,
    lastFlipMs = 120,
    alternates = [],
    onDone,
  } = options;

  const textNode = [...element.childNodes].find(
    (node) => node.nodeType === Node.TEXT_NODE && node.textContent.trim(),
  );
  const finishNow = () => {
    element.dataset.flap = 'done';
    onDone?.();
    return { cancel() {} };
  };
  if (!textNode) return finishNow();

  const text = textNode.textContent;
  const origin = element.getBoundingClientRect();
  const style = getComputedStyle(element);
  const font = `${style.fontStyle} ${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
  const layer = document.createElement('span');
  layer.className = 'flap-layer';
  layer.setAttribute('aria-hidden', 'true');
  const range = document.createRange();
  const start = performance.now() + delay;
  const cells = [];

  if (mode === 'word') {
    range.selectNodeContents(textNode);
    const rect = range.getBoundingClientRect();
    const x = rect.left - origin.left;
    const box = { x, y: rect.top - origin.top, w: Math.max(rect.width, element.clientWidth - x), h: rect.height };
    const sequence = [' ', ...alternates, text.trim()];
    const durations = sequence.slice(1).map((_, index, list) => (index === list.length - 1 ? 190 : 120));
    cells.push(createCell(layer, box, sequence, start, durations, true));
  } else {
    let order = 0;
    for (let index = 0; index < text.length; index += 1) {
      const character = text[index];
      if (!/\s/.test(character)) {
        range.setStart(textNode, index);
        range.setEnd(textNode, index + 1);
        const rect = range.getBoundingClientRect();
        if (rect.width && rect.height) {
          const sequence = [' '];
          const scramble = /[\p{L}\p{N}]/u.test(character)
            ? similarCharacters(character, font, poolFor(character, pool))
            : [];
          const count = scramble.length ? randomInt(flips[0], flips[1]) : 0;
          for (let flip = 0; flip < count; flip += 1) sequence.push(pickDifferent(scramble, sequence[sequence.length - 1]));
          sequence.push(character);
          const durations = sequence.slice(1).map((_, step, list) => (step === list.length - 1 ? lastFlipMs : flipMs + (step * 5)));
          const box = { x: rect.left - origin.left, y: rect.top - origin.top, w: rect.width, h: rect.height };
          cells.push(createCell(layer, box, sequence, start + (order * stagger) + (Math.random() * 12), durations));
          order += 1;
        }
      }
    }
  }

  if (!cells.length) return finishNow();
  element.appendChild(layer);
  element.dataset.flap = 'running';

  let finished = false;
  const removeLayer = () => layer.remove();
  const finish = (instant) => {
    if (finished) return;
    finished = true;
    window.removeEventListener('resize', onResize);
    cells.forEach(settle);
    element.dataset.flap = 'done';
    if (instant) removeLayer();
    else {
      layer.classList.add('flap-layer--out');
      window.setTimeout(removeLayer, 240);
    }
    onDone?.();
  };
  // A new layout would leave the measured cells in the wrong place: hand back to the text at once.
  const onResize = () => finish(true);
  window.addEventListener('resize', onResize);

  const run = {
    update(now) {
      if (finished) return true;
      let allDone = true;
      cells.forEach((cell) => {
        if (!updateCell(cell, now)) allDone = false;
      });
      if (allDone) finish(false);
      return allDone;
    },
    cancel() {
      finish(true);
    },
  };
  schedule(run);
  return run;
}

/**
 * Resolves true once the element's font is ready, or false after `timeout`: then the flip is
 * skipped and the text shows at once, so a slow font never holds the headline back for long.
 */
export async function fontReady(element, timeout = 900) {
  if (!document.fonts?.load) return true;
  const style = getComputedStyle(element);
  const font = `${style.fontStyle} ${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
  const timer = new Promise((resolve) => { window.setTimeout(() => resolve('timeout'), timeout); });
  try {
    const result = await Promise.race([document.fonts.load(font, element.textContent || 'A'), timer]);
    return result !== 'timeout';
  } catch {
    return false;
  }
}
