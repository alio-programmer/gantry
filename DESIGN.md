---
name: Gantry
description: A quiet departure board for the dev servers on one machine.
colors:
  bg-well: "#0d0e09"
  bg-canvas: "#14150f"
  bg-surface: "#1a1b13"
  bg-elevated: "#21221a"
  text-primary: "#f0e9d8"
  text-secondary: "#b4b1a2"
  text-muted: "#928f82"
  accent-primary: "#efb45a"
  accent-hover: "#f7c36e"
  accent-fg: "#1c1407"
  state-live: "#9ccb8b"
  state-fault: "#e8836a"
  state-idle: "#6f6d62"
  border-subtle: "#f0e9d81c"
  border-strong: "#f0e9d833"
typography:
  wordmark:
    fontFamily: "Barlow Condensed"
    fontSize: "15px"
    fontWeight: 700
    lineHeight: 1
    letterSpacing: "0.24em"
  numeral:
    fontFamily: "Barlow Condensed"
    fontSize: "25px"
    fontWeight: 600
    lineHeight: 1
    letterSpacing: "0.01em"
  count:
    fontFamily: "Barlow Condensed"
    fontSize: "22px"
    fontWeight: 600
    lineHeight: 1
  title:
    fontFamily: "Barlow Condensed"
    fontSize: "19px"
    fontWeight: 600
    lineHeight: 1.1
    letterSpacing: "-0.02em"
  project-name:
    fontFamily: "Barlow Condensed"
    fontSize: "17.5px"
    fontWeight: 600
    lineHeight: 1.15
    letterSpacing: "-0.015em"
  status:
    fontFamily: "Barlow Condensed"
    fontSize: "12px"
    fontWeight: 600
    lineHeight: 1
    letterSpacing: "0.1em"
  micro-label:
    fontFamily: "Barlow Condensed"
    fontSize: "10.5px"
    fontWeight: 600
    lineHeight: 1.2
    letterSpacing: "0.18em"
  body:
    fontFamily: "Atkinson Hyperlegible Next"
    fontSize: "12px"
    fontWeight: 400
    lineHeight: 1.5
  description:
    fontFamily: "Atkinson Hyperlegible Next"
    fontSize: "11px"
    fontWeight: 400
    lineHeight: 1.5
  mono:
    fontFamily: "Atkinson Hyperlegible Mono"
    fontSize: "11px"
    fontWeight: 400
    lineHeight: 1.6
rounded:
  shell: "4px"
  popover: "3px"
  control: "2px"
spacing:
  gutter: "14px"
  rail: "60px"
components:
  button-primary:
    backgroundColor: "{colors.accent-primary}"
    textColor: "{colors.accent-fg}"
    rounded: "{rounded.control}"
    padding: "0 14px"
    height: "32px"
  button-primary-hover:
    backgroundColor: "{colors.accent-hover}"
    textColor: "{colors.accent-fg}"
    rounded: "{rounded.control}"
    padding: "0 14px"
    height: "32px"
  button-ghost:
    backgroundColor: "transparent"
    textColor: "{colors.text-secondary}"
    rounded: "{rounded.control}"
    padding: "0 10px"
    height: "30px"
  button-icon:
    backgroundColor: "transparent"
    textColor: "{colors.text-secondary}"
    rounded: "{rounded.control}"
    height: "28px"
    width: "28px"
  input:
    backgroundColor: "{colors.bg-well}"
    textColor: "{colors.text-primary}"
    rounded: "{rounded.control}"
    padding: "0 10px"
    height: "34px"
  popover:
    backgroundColor: "{colors.bg-elevated}"
    textColor: "{colors.text-primary}"
    rounded: "{rounded.popover}"
    padding: "8px 10px"
---

# Design System: Gantry

## Design Charter (protocol step 1)

Governed by the global **UI Design & Anti-Generic Aesthetic Protocol** (`~/.claude/skills/ui-design-protocol`). The five charter decisions:

1. **Anchor.** A signal gantry spanning the tracks at night, and the matte departure board hanging from it in a station concourse: Swiss-timetable discipline (ruled rows, destination in large condensed type, platform numeral at the left, remarks in small type) with amber characters. The board's hierarchy maps one-to-one onto the product's data: **platform = port, destination = project, remarks = status, time = uptime.**
2. **Colour.** Olive-black ballast, aged-paper text, one signal-amber accent, two muted semantic states (sage live, rust fault). No pure black or white, no gray ramp, no gradients.
3. **Type.** Barlow Condensed (signage voice: wordmark, destinations, platform numerals, status, counts, tracked labels) + Atkinson Hyperlegible Next (UI voice: sentences, controls, forms) + Atkinson Hyperlegible Mono (literal commands and logs only). All three are OFL, self-hosted through Fontsource; the packaged app never depends on an installed or remote font.
4. **Surface grammar: Hairline Architectural.** 1px rules, radii of 2-4px, flat fills, no shadows (one recorded exception below).
5. **Layout.** Asymmetric: a 60px numeral rail at the left of every row, the destination column beside it, controls at the far right; a header whose largest element is the live fraction (`02/04`); a 3px service line along the top edge.

## Audit of v1 against the protocol

The first design ("The Night Platform", system fonts, glass shell) was audited before this redesign. It broke these rules, and each is fixed:

| Protocol rule | v1 | v2 |
| --- | --- | --- |
| No default system fonts as the primary voice | Segoe UI Variable and Bahnschrift carried every sentence and label | Self-hosted Barlow Condensed / Atkinson Hyperlegible stack |
| Hairline architecture: radii 0-4px, no shadows | 16/12/8/7px radii, three deep shadows, amber glow on the primary button | 4/3/2px radii, flat fills, no glow |
| Gradients only if structural | Gradient shell fill, gradient sweep on "starting", radial demo backdrop | Solid fills; "starting" is a flashing lamp (caution aspect), not a sweep |
| Silhouette test: a clear focal point | Four equal-weight rows; the port was a small chip | The platform numeral is the focal point of each row; the live fraction leads the header |
| Container overuse | Bordered port chips, outlined everything | The port is type, not a chip; one outlined control per row |
| Detail pass | 9px labels, 9.5px hints | Floor is 10.5px for tracked caps, 11px for prose |

## Colours

All values are CSS variables in `src/renderer/src/styles.css` (`:root`) and are consumed through Tailwind aliases (`bg-canvas`, `text-fg-2`, `border-rule`...). The default Tailwind palette, radii and shadows are reset in `@theme`, so an off-palette utility does not compile. The icon generator reads the same variables, so the UI and every shipped icon share one source.

| Token | Hex | Role |
| --- | --- | --- |
| `--bg-well` | `#0d0e09` | Recessed: fields, log surface |
| `--bg-canvas` | `#14150f` | The panel |
| `--bg-surface` | `#1a1b13` | Reserved tonal step |
| `--bg-elevated` | `#21221a` | Overlays: menu, toast, dialog |
| `--text-primary` | `#f0e9d8` | Primary text, wordmark, mark |
| `--text-secondary` | `#b4b1a2` | Descriptions, icon controls |
| `--text-muted` | `#928f82` | Paths, hints, stopped state, micro labels |
| `--accent-primary` | `#efb45a` | Action, focus, the platform door (live link), starting |
| `--accent-hover` | `#f7c36e` | Hover for accent only |
| `--accent-fg` | `#1c1407` | Text on accent |
| `--state-live` | `#9ccb8b` | A server that answers on its port |
| `--state-fault` | `#e8836a` | Failure and destructive actions |
| `--state-idle` | `#6f6d62` | Unlit lamp (non-text) |
| `--border-subtle` / `--border-strong` | bone at 11% / 20% | Hairlines |

### Contrast (WCAG 2.x, computed, not estimated)

Every text/surface pair passes AA (4.5:1). Floor values:

| Pair | Ratio |
| --- | --- |
| `text-primary` on canvas | 15.2:1 |
| `text-secondary` on canvas | 8.5:1 |
| `text-muted` on canvas / elevated / hover wash | 5.7 / 4.95 / 5.1:1 |
| `accent` on canvas | 9.9:1 |
| `state-live` on canvas | 9.9:1 |
| `state-fault` on canvas / elevated | 6.9 / 6.0:1 |
| `accent-fg` on accent | 9.8:1 |

### Named rules

- **One Signal Rule.** Amber is for action, focus, the live link and starting. There is no second decorative accent. Sage appears only after a port answers; rust only for a failure.
- **The Port Is the Door.** The platform numeral becomes a link (amber, with an "Open" label) exactly when the server is reachable. Before that it is a readout.
- **Text Plus Shape Plus Colour.** State is always a word, a lamp shape and a colour together. "Running" says Running.

## Typography

| Role | Face | Size / weight / tracking |
| --- | --- | --- |
| Wordmark | Barlow Condensed | 15px / 700 / 0.24em, uppercase |
| Platform numeral (port) | Barlow Condensed | 25px / 600, tabular |
| Live fraction | Barlow Condensed | 22px / 600, tabular |
| Sheet title, dialog title | Barlow Condensed | 19px / 600 / -0.02em |
| Project name (destination) | Barlow Condensed | 17.5px / 600 / -0.015em |
| Status, uptime | Barlow Condensed | 12px / 600 / 0.1em, uppercase, tabular |
| Micro label, column head | Barlow Condensed | 10.5px / 600 / 0.18em, uppercase |
| Body, controls, forms | Atkinson Hyperlegible Next | 12px / 400-600 |
| Descriptions, hints | Atkinson Hyperlegible Next | 11px / 400 |
| Commands, logs | Atkinson Hyperlegible Mono | 11px / 400 |

**Two Voices Rule.** The condensed face speaks in nouns and numbers (names, ports, times, states). The humanist face speaks in sentences. Monospace is reserved for literal command output; a monospace label is a costume.

Atkinson Hyperlegible was chosen for the body because the panel's text is small and its letterforms are built to be told apart (0/O, 1/l/I), which matters for ports, paths and commands.

## Layout

Fixed desktop panel: a 372x568 window containing a 360x556 panel inside a 6px transparent margin. Collapsed: a 52px pill in a 64px window.

- 52px header: mark, wordmark, live fraction (`02/04 LIVE`, plus `N FAILED` when relevant), settings, collapse.
- 26px column head: `PORT` above the rail, `PROJECT` above the destination column.
- Rows (min 76px, 14px gutters, 1px rule): numeral rail (60px) | destination (name, status line, path or failure message) | controls (start/stop outlined, logs, overflow).
- 52px footer: Add project at the left, Start all / Stop all at the right.
- 3px **service line** inset along the top edge: one segment per project, visible in the expanded and collapsed states.

Paths truncate from the left (`...\Projects\Bug Board`), because the folder name is the part that identifies the project. A failure message may wrap to two lines: failures explain themselves.

## Elevation and shape

Hairline Architectural: crisp 1px borders, shell radius 4px, popovers 3px, controls and chips 2px, state lamps are circles. Rows and buttons are flat. Overlays (menu, toast, dialog) are opaque `bg-elevated` with a hairline and no shadow; the dialog sits on a flat scrim with no blur.

**Recorded exception (protocol: "do not silently bend the rule").** The panel has one shadow, `0 1px 5px`, because it is a transparent OS window floating over arbitrary desktop content and needs a contact edge. It is sized to stay inside the 6px transparent margin so it cannot clip into a hard line.

## Motion

Purposeful and short. "Starting" is a lamp flashing at caution (opacity pulse, 1.4s), the signal-box convention for "proceed with care". When a server turns live, its numeral flips like a split-flap character (300ms). Menus, toasts and sheets ease in over 100-160ms. `prefers-reduced-motion` removes all of it.

## Brand

**Name: Gantry.** A gantry carries signals and boards over many tracks at once; Gantry carries the state of many servers over one machine.

**Mark.** A squared G cut like a split-flap departure-board character, with the crossbar as the lit amber lamp. Geometry lives in `src/shared/glyph.json` and is shared by the React `<Mark/>` and the icon generator.

- A hairline slot cuts the left post at mid-height, the gap in a split-flap character. It is drawn only when the mark is 28px or larger, so small sizes stay solid and crisp.
- The lamp is the status light. In the header it stays amber (brand). In the tray it follows the board: unlit (idle), sage (live), amber (starting), rust (failure).
- One accent colour only. Plate: `bg-canvas` with a bone hairline.
- Rejected: a cantilever arm with a hanging lamp (reads as a gallows), a Pi-shaped gate (reads as a torii or gong), a 2x2 grid (resembles another company's logo), a split-flap tile pair (generic).

`npm run icons` renders every asset: app and tray icons, the macOS app icon and menu-bar icons, the Microsoft Store tile set, Store listing art and the SVG masters (`build/logo.svg`, `build/mark.svg`).

## Components

- **Primary button.** Accent fill, `accent-fg` text, 2px radius, 32px tall. Hover lifts to `accent-hover`. Disabled becomes an outline. Used for Add / Save only.
- **Ghost button.** Transparent, `text-secondary`; wash on hover. Icon buttons are 28px; the row's start/stop is the only outlined control and turns accent (start) or fault (stop) on hover.
- **Field.** 34px, `bg-well`, 1px rule; focus is a double rule in accent, never a glow.
- **Switch.** A rectangular rocker (32x16), accent when on. A lever, not a pill.
- **Row.** Flat, full-bleed, hairline separated. Starting: flashing numeral and a lamp with an expanding ring. Failed: `FAILED` label plus the message and a "View logs" link.
- **Toast / menu / dialog.** Opaque `bg-elevated`, hairline, 3px radius; two toasts maximum; errors announce as alerts.
- **Logs.** `bg-well`, mono output, system lines in the condensed face prefixed `>`.

## macOS adaptation

The Mac build keeps the panel, tokens, type and surface grammar as they are. Only what the platform owns changes.

- **App icon** (`build/icon.icns`, 16-1024px). The mark sits on a squircle plate that fills 824/1024 of the canvas, Apple's icon grid, with a corner radius of 22.5% of the plate and a bone hairline from 64px up. No shadow is baked in: macOS draws its own under Dock and Finder icons, and the no-shadow rule stands.
- **Shortcut labels** use Apple's modifier symbols (⌃ ⌥ ⇧ ⌘) in the existing key chips, because that is how Mac apps and Apple's own documentation write shortcuts. "Ctrl+Option+Cmd" would read as a Windows port. They are key labels, not icons, so the rule against glyph icons is untouched.
- **Copy** names the Mac's own places: "menu bar" for "tray", "this Mac" for "this PC", `/Users/you/Projects/my-app` as the folder placeholder, and the login shell and `~/.zprofile` in the missing-tool advice.

**Recorded exceptions.**

1. **The menu-bar icon is coloured, not a template image.** Apple's guidance is a monochrome template image that the system tints for light and dark menu bars. A template cannot carry colour, and here the lamp's colour is the state of the board (sage live, amber starting, rust failure). So the menu bar gets the same plated mark as the Windows tray: the dark plate keeps the lamp legible on light and dark menu bars (checked on both). State keeps a cue beyond colour: the lamp is unlit when idle, and the tooltip names the state.
2. **The modifier symbols come from a system font.** Barlow Condensed has no ⌃ ⌥ ⇧ ⌘ glyphs, so those four characters fall back to the system font while the rest of the chip stays Barlow. On a Mac that fallback is certain, because they are Apple's own key symbols and its system fonts carry them. On Windows they only appear in the `?demo=mac` browser demo, where a Windows symbol font stands in. This bends "never rely on installed fonts" for four characters; bundling a symbol font for them would add weight and change nothing a Mac shows.

## Final self-check (protocol)

- **Silhouette.** In grayscale: the large numeral column and the `01/04` fraction lead; names follow; controls recede.
- **Swap.** The platform numeral rail, uppercase remarks, split-flap flip, flashing lamp and service line are specific to a status board for local servers; the panel would look wrong on an unrelated SaaS page.
- **Detail.** 14px gutters, 1px rules, 2px focus rings (`:focus-visible`), 4.5:1 contrast verified by script, no text below 10.5px.

## Do and do not

**Do**
- Set ports, names, times and states in Barlow Condensed; set sentences in Atkinson Hyperlegible Next.
- Keep amber for action, focus, the live link and starting.
- Keep the service line visible in both expanded and collapsed states.
- Consume tokens (`bg-canvas`, `text-fg-2`, `rounded-ctl`), never raw hex.

**Do not**
- Add cards, nested containers, shadows, glow, blur or gradients.
- Use sage for anything but a live server, or rust for anything but a failure.
- Make the port look clickable before the server answers.
- Use emoji or glyph characters as icons; use the drawn icon set or the mark.
- Turn the mark into a multi-colour logo: one amber lamp is the whole identity.
