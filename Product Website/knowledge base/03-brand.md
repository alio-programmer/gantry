# 03 · Brand

A summary of the app's `DESIGN.md` and `src/renderer/src/styles.css`. Ready-made files are in
[assets/](assets/).

## Anchor

A signal gantry at night and the departure board hanging from it. Swiss-timetable
discipline: ruled rows, destination in large condensed type, platform number at the left,
remarks in small type, amber characters on dark.

The board maps onto the data: **platform = port, destination = project, remarks = status,
time = uptime.**

## Colour

Import [assets/gantry-tokens.css](assets/gantry-tokens.css). Use tokens, never loose hex.

| Token | Hex | Role |
| --- | --- | --- |
| `--bg-well` | `#0d0e09` | Recessed areas, log surface, composition background |
| `--bg-canvas` | `#14150f` | The panel |
| `--bg-surface` | `#1a1b13` | Reserved tonal step |
| `--bg-elevated` | `#21221a` | Menus, notices, dialogs |
| `--text-primary` | `#f0e9d8` | Primary text, wordmark, mark frame (aged paper) |
| `--text-secondary` | `#b4b1a2` | Descriptions |
| `--text-muted` | `#928f82` | Paths, hints, stopped state, small labels |
| `--accent-primary` | `#efb45a` | Signal amber: action, focus, the live link, starting |
| `--accent-hover` | `#f7c36e` | Hover on accent only |
| `--accent-fg` | `#1c1407` | Text on amber |
| `--state-live` | `#9ccb8b` | A server that answers (sage) |
| `--state-fault` | `#e8836a` | Failure and destructive actions (rust) |
| `--state-idle` | `#6f6d62` | Unlit lamp. Not for text. |

Rules and washes are bone (`240 233 216`) at 11% (`--border-subtle`), 20%
(`--border-strong`), 5% (`--wash-hover`) and 9% (`--wash-active`).

### Contrast

WCAG 2.x ratios, computed from the tokens on 28 November 2026. Body text needs 4.5:1.

| Text on | well | canvas | surface | elevated |
| --- | --- | --- | --- | --- |
| `text-primary` | 16.01 | 15.17 | 14.34 | 13.26 |
| `text-secondary` | 9.00 | 8.52 | 8.06 | 7.45 |
| `text-muted` | 5.97 | 5.66 | 5.35 | 4.95 |
| `accent-primary` | 10.47 | 9.92 | 9.38 | 8.67 |
| `accent-hover` | 11.98 | 11.35 | 10.73 | 9.93 |
| `state-live` | 10.45 | 9.90 | 9.36 | 8.66 |
| `state-fault` | 7.28 | 6.89 | 6.52 | 6.03 |
| `state-idle` (not for text) | 3.73 | 3.53 | 3.34 | 3.09 |

`accent-fg` on `accent-primary` is 9.84:1, and on `accent-hover` 11.27:1.

### If the website wants a light section

The product is **dark only**. On a paper surface (`#f0e9d8`), the brand colours fail as text:
amber 1.53, live 1.53, fault 2.20, secondary 1.78, muted 2.68. Dark ink passes
(`#14150f` 15.17, `#1c1407` 15.06). A light section would need new tokens, defined with
computed contrast in the website's own charter. Never set amber text on paper.

### Colour rules

- **One Signal Rule.** Amber means action, focus, the live link or starting. There is no
  second decorative accent.
- Sage only for a server that answers. Rust only for a failure.
- **Text plus shape plus colour.** A state is always a word, a lamp shape and a colour.
- No gradients, glow or purple.

## Type

| Voice | Face | Used for |
| --- | --- | --- |
| Signage | Barlow Condensed 500, 600, 700 | Wordmark, ports, project names, states, counts, tracked capitals |
| Sentences | Atkinson Hyperlegible Next | Body text, controls, forms |
| Literal | Atkinson Hyperlegible Mono | Real commands and log output only |

**Two Voices Rule:** the condensed face speaks in nouns and numbers, the humanist face in
sentences. A monospace label is a costume.

All three are OFL. **Self-host them.** The app uses these npm packages:
`@fontsource/barlow-condensed`, `@fontsource-variable/atkinson-hyperlegible-next`,
`@fontsource-variable/atkinson-hyperlegible-mono`. Self-hosting also keeps visitors'
requests off third-party font servers, which matches the no-tracking promise.

Use `font-variant-numeric: tabular-nums` for ports and counts. Measured in the built app:
with it, `1111` and `0000` have equal width in Barlow Condensed 500, 600 and 700. Without
it, they do not.

App type roles. These sizes suit a 372 px panel. On a web page, scale them up (suggested body
text 16 px or more) and keep each role's weight and tracking.

| Role | Size / weight / tracking |
| --- | --- |
| Wordmark | 15 px / 700 / +0.24em, capitals |
| Port numeral | 25 px / 600 |
| Live fraction | 22 px / 600 |
| Sheet title | 19 px / 600 / −0.02em |
| Project name | 17.5 px / 600 / −0.015em |
| State, uptime | 12 px / 600 / +0.1em, capitals |
| Micro label | 10.5 px / 600 / +0.18em, capitals |
| Body | 12 px / 400 to 600 |
| Description, mono | 11 px / 400 |

## Surface and layout

- **Hairline Architectural:** 1 px rules, flat fills, radii of 4 px (shell), 3 px (popover)
  and 2 px (control).
- No shadows. The one recorded exception is the floating panel's faint contact shadow, which
  is already part of the screenshots.
- No glass, blur or card stacks.
- Asymmetric: a 60 px port rail at the left of each row, 14 px gutters, and the live fraction
  as the largest thing in the header.

## The mark

Geometry is on a 100-unit grid in `src/shared/glyph.json`: top bar, bottom bar, left post,
short right post and the lamp crossbar.

- The split-flap slot through the left post appears only at **28 px and larger**. Below that,
  use the solid post.
- One amber lamp is the identity. Never make the mark multicolour. The frame is
  `text-primary` on dark.
- Other lamp colours mean board state (as in the tray). Use them only to explain state.
- Wordmark: "GANTRY" in Barlow Condensed 700, capitals, +0.24em.
- Clear space and a minimum size are not defined yet. Define them in the website's charter.
- Rejected earlier, so do not bring them back: a cantilever arm with a hanging lamp (reads as
  a gallows), a pi-shaped gate (reads as a torii), a 2×2 grid, a split-flap tile pair.

| Asset | Use |
| --- | --- |
| `gantry-app-icon.svg` | App icon on its plate, with the slot |
| `gantry-app-icon-300.png`, `gantry-app-icon-256.png` | Raster app icons |
| `gantry-mark.svg` | Mark alone with the slot, 28 px and up. Has built-in padding. |
| `gantry-mark-small.svg` | Solid-post mark for small sizes. No padding. |
| `gantry-favicon.svg` | Plated, solid post, sized for a browser tab (made for the website) |
| `gantry-mark-lamp-idle`, `-live`, `-starting`, `-fault` (`.svg`) | Explaining the tray lamp |
| `gantry-tokens.css` | The app's `:root` tokens, copied unchanged |

## The service line

3 px tall, one segment per project, 2 px gaps. Running is sage. Starting is amber and pulses.
Stopping is amber at 45%. Failed is rust. Stopped is bone at 12%. An empty board shows one
segment of bone at 8%.

## Motion

| Moment | Spec |
| --- | --- |
| Starting lamp | Opacity 1 → 0.38 → 1, 1.4 s, ease-in-out, repeating |
| Starting ring | Scale 0.68 → 1.35, opacity 0.85 → 0 by 70% of the cycle, 1.7 s, `cubic-bezier(0.22, 1, 0.36, 1)`, repeating |
| Ready: split-flap flip | From `perspective(160px) rotateX(-88deg)`, opacity 0.2, to flat. 300 ms, `cubic-bezier(0.2, 0.7, 0.2, 1)`, once |
| Notice, sheet, menu | 160, 150, 100 ms short fade and slide |

`prefers-reduced-motion` removes all of it. Keep that on the web.

## Icons and voice

- Icons: Lucide (the app uses `lucide-react`), strokes about 1.7 to 2.4. No emoji, glyph
  characters or sparkle icons.
- Voice: short and plain, states facts, names the next action. For example:
  "Servers stop when Gantry quits. Nothing is left running in the background."
