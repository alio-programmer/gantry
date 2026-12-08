# 05 · Landing page brief

Input for the website's Design Charter, not the charter itself. Items marked **(idea)** are
suggestions, not decisions.

## Goal

A Windows developer who works with Node understands in a few seconds what Gantry does,
trusts it enough to download it, and knows what they need installed first.

- **Primary action:** Download for Windows.
- **Secondary action:** See how it works.

## Message order

1. **What:** a small always-on-top panel that starts, stops and opens your local Node dev
   servers.
2. **Why:** one click from idle to running. You see the moment it is ready. Failures explain
   themselves.
3. **Trust:** local, no account, no tracking, MIT licensed, and free (confirm).
4. **Requirements:** Windows 10 (1809 or later) or 11, Node.js and your package manager.

## Page structure (idea)

| # | Section | Images | Features (02) |
| --- | --- | --- | --- |
| 1 | Hero: headline left, panel right. Download button with the requirement line directly under it. | `panel/01`, or `compositions/hero-panel-with-copy-space` | F1 to F3 |
| 2 | Add, start, open, set as three ruled timetable rows rather than three equal cards. | `panel/11`, `panel/03`, `details/row-running` | F9, F1, F3 |
| 3 | The port is the door: the number turns into a link only when the server answers. | `details/row-starting`, `details/toast-project-live`, `panel/05` | F2, F3 |
| 4 | Failures explain themselves. | `details/row-failed`, `panel/14` | F5, F16 |
| 5 | Stays out of the way: pill, shortcut, tray lamp, notifications. | `pill/*`, lamp SVGs in `assets/` | F17 to F22 |
| 6 | It finds the details. Frameworks and package managers as plain text. | `details/add-detection-summary` | F9 to F12 |
| 7 | Local and private. | `panel/17-settings-storage`, optional | F23, privacy table |
| 8 | Download: version, file name, size, SHA-256, requirements, unsigned-app note. | `pill/pill-all-live` | See 07 |
| 9 | FAQ | `panel/08`, optional | See 06 |
| 10 | Footer: licence, privacy, third-party notices, contact. | `assets/gantry-mark.svg` | |

## Design direction (starting point)

- **Anchor:** the departure board. The page can read like a timetable: ruled sections, a left
  rail of port-like numerals, tracked capital labels.
- **Colour:** `assets/gantry-tokens.css`, dark surfaces, amber only for the primary action,
  focus and links.
- **Type:** Barlow Condensed for display, Atkinson Hyperlegible Next for body, Mono only for
  commands and checksums.
- **Surface:** Hairline Architectural. Rules and flat fills, not soft cards.
- **Layout:** asymmetric, with one focal point per section. In the hero it is the panel.
- **(idea)** A page-level service line at the top with one segment per section, lighting up
  as the reader scrolls.
- **(idea)** Port numerals do the split-flap flip once as they scroll into view, and a
  "starting" lamp pulses. Honour `prefers-reduced-motion`.

## Avoid

- A centred hero with a pill badge, two buttons and three identical icon cards.
- Purple or indigo gradients, glow, glass or blur, blurred orbs, sparkle icons, bouncy motion.
- Inter, Roboto or system fonts as the main voice.
- Laptop or browser frames around the panel, and 3D tilts.
- Redrawing the panel in HTML with made-up states. Use the screenshots, or the real interface
  (below).
- Amber text on a light surface.

## Option: a live demo

The real interface runs in a plain browser against a mock backend. Run `npm run dev:ui` (or
start `renderer-demo` from `.claude/launch.json`), then add `?demo=1`, `?demo=empty` or
`?demo=store`, optionally with `&view=settings`, `add` or `logs`.

A website could embed a built copy as a "try the board" section. First replace the data in
`src/renderer/src/lib/mock.ts` with neutral data (`tools/demo-data.cjs` is a starting point),
because the built-in data shows the author's folders and version 1.0.0. Label it clearly as a
demo that runs nothing. This is separate work and has not been tried.

## Accessibility

- WCAG AA, using the contrast table in 03. Compute any new pair.
- A visible 2 px amber ring on `:focus-visible`, and every action reachable by keyboard.
- Headlines are real text, never part of an image. Alt text starts from 04.
- State is never shown by colour alone.
- Honour `prefers-reduced-motion`.

## Responsive and speed

- At a 375 px phone width with 16 px gutters, a panel shows at about 343 px (92% of true
  size). Check small text on a real phone.
- Pills can run the full width. Swap three-screen layouts for single panels on phones.
- WebP or AVIF with PNG masters, explicit `width` and `height`, lazy-load below the fold.
- Self-host fonts (latin and latin-ext).
- No third-party scripts or analytics by default, to match the product's promise. If you add
  any, say so in the website's privacy statement.

## Before calling the page done

- [ ] The website's `DESIGN.md` charter was written first.
- [ ] Protocol self-check passed: silhouette, swap and detail.
- [ ] Every claim traces to 02, and nothing from "Do not say" slipped in.
- [ ] Only Page and Optional images are used, each with alt text.
- [ ] Contrast computed for every text and surface pair.
- [ ] Real screenshots of the finished page at desktop and phone widths, checked by eye,
      including hover and keyboard focus.
- [ ] The blockers in 07 are cleared before the Download button goes live.
