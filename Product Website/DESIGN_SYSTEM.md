# Gantry Website Design System

**Status:** Visual language extracted from the 32 supplied reference screenshots and the product knowledge base, 28 November 2026; updated to reflect the portable build's local-file storage fix.  
**Scope:** Landing, download and privacy pages. This document defines the visual system only; it is not implementation code and does not replace the website Design Charter required in `DESIGN.md` before UI work begins.

## 1. Visual thesis

### Anchor

A **railway signal gantry at night**, with a split-flap departure board suspended beneath it, interpreted through **Swiss-timetable discipline**.

The product's information architecture maps directly to the visual metaphor:

| Departure board | Gantry |
| --- | --- |
| Platform | Port |
| Destination | Project |
| Remarks | State or error |
| Time | Uptime |
| Signal line | Aggregate server health |

### Character

- **Operational, not decorative:** every colour, rule and numeral communicates something.
- **Nocturnal and warm:** olive-black ballast, aged-paper type and a single amber signal.
- **Compact but calm:** dense information is organised by ruled rows and alignment, not compressed into cards.
- **Precise and recoverable:** failures are legible, specific and visually distinct without becoming alarming.
- **Industrial editorial:** condensed signage, restrained humanist sentences, literal monospace only where the content is truly literal.

The page should feel like a departure board for localhost—not a generic developer SaaS template.

## 2. Colour system

The product is **dark only**. Use the supplied semantic tokens from `knowledge base/assets/gantry-tokens.css`; do not introduce loose or ad-hoc hex values during implementation.

### Surfaces

| Token | Value | Role |
| --- | --- | --- |
| `--bg-well` | `#0d0e09` | Deepest recess: log output, fields and full-bleed composition background |
| `--bg-canvas` | `#14150f` | Primary dark canvas and product panel |
| `--bg-surface` | `#1a1b13` | Reserved intermediate tonal step; use sparingly |
| `--bg-elevated` | `#21221a` | Menus, notices and dialogs only |

These are olive-tinted neutrals, not pure black. Surface changes should be shallow and deliberate; the interface is predominantly flat.

### Text

| Token | Value | Role |
| --- | --- | --- |
| `--text-primary` | `#f0e9d8` | Headlines, project names, primary controls, wordmark and mark frame |
| `--text-secondary` | `#b4b1a2` | Descriptions, supporting copy and secondary data |
| `--text-muted` | `#928f82` | Paths, hints, inactive data and small labels |

Primary type resembles aged paper rather than white. Muted text remains readable and must not be faded further with opacity.

### Signal and action

| Token | Value | Role |
| --- | --- | --- |
| `--accent-primary` | `#efb45a` | Primary action, focus, live localhost links and Starting state |
| `--accent-hover` | `#f7c36e` | Hover treatment for amber actions only |
| `--accent-fg` | `#1c1407` | Text and icons placed on filled amber |

**One Signal Rule:** amber is the sole decorative/functional accent. Do not introduce a second accent hue for variety.

### Operational states

| Token | Value | Meaning | Constraint |
| --- | --- | --- | --- |
| `--state-live` | `#9ccb8b` | Running server that answers on its port | Sage is not a general success or decoration colour |
| `--state-fault` | `#e8836a` | Failure, error and destructive action | Rust is not a general warning or brand accent |
| `--state-idle` | `#6f6d62` | Unlit lamp | Non-text only; insufficient contrast for copy |

Every operational state uses **word + lamp shape + colour**. Colour alone is never the carrier of meaning.

### Rules, washes and scrim

| Token | Value | Use |
| --- | --- | --- |
| `--border-subtle` | Bone `240 233 216` at 11% | Default 1 px dividers, input and shell outlines |
| `--border-strong` | Bone at 20% | Emphasised outlines and stronger interactive boundaries |
| `--wash-hover` | Bone at 5% | Quiet hover fill |
| `--wash-active` | Bone at 9% | Pressed or selected fill |
| `--scrim` | `rgb(8 9 6 / 0.66)` | Modal dimming only |

### Verified contrast

These WCAG 2.x ratios were computed from the supplied tokens in the knowledge base. Body text requires at least **4.5:1**.

| Text on → | Well | Canvas | Surface | Elevated |
| --- | ---: | ---: | ---: | ---: |
| Primary | 16.01 | 15.17 | 14.34 | 13.26 |
| Secondary | 9.00 | 8.52 | 8.06 | 7.45 |
| Muted | 5.97 | 5.66 | 5.35 | 4.95 |
| Amber | 10.47 | 9.92 | 9.38 | 8.67 |
| Amber hover | 11.98 | 11.35 | 10.73 | 9.93 |
| Sage live | 10.45 | 9.90 | 9.36 | 8.66 |
| Rust fault | 7.28 | 6.89 | 6.52 | 6.03 |
| Idle, non-text only | 3.73 | 3.53 | 3.34 | 3.09 |

`accent-fg` on `accent-primary` is **9.84:1**; on `accent-hover` it is **11.27:1**.

Do not put amber, sage, rust, secondary or muted brand text on the aged-paper colour: those pairings fail. A light section is outside the extracted system and would require new, separately contrast-tested tokens in the website charter.

### Colour prohibitions

- No pure white or pure black as the principal canvas or text colour.
- No gradients, glow, neon, purple, indigo, glass colour washes or blurred coloured ornaments.
- No amber text on light surfaces.
- No decorative use of operational sage or rust.

## 3. Typography

### Three typefaces, two voices

All three families are OFL-licensed and must be **self-hosted** in latin and latin-ext subsets. Self-hosting preserves the visual identity and avoids third-party font requests.

| Voice | Family | Weights and role |
| --- | --- | --- |
| Signage | **Barlow Condensed** | 500, 600, 700. Display headings, wordmark, ports, project names, states, counts and tracked capitals |
| Sentences | **Atkinson Hyperlegible Next** | Body copy, descriptions, controls, buttons and forms |
| Literal | **Atkinson Hyperlegible Mono** | Real commands, log output and website checksums only |

**Two Voices Rule:** condensed type speaks in nouns, numbers and signage; the humanist face speaks in sentences. Monospace is not a substitute for a label style and must not become a general aesthetic texture.

Recommended self-host packages:

- `@fontsource/barlow-condensed`
- `@fontsource-variable/atkinson-hyperlegible-next`
- `@fontsource-variable/atkinson-hyperlegible-mono`

### Source hierarchy observed in the app

These are product measurements at its native 372 px window width, not website headline sizes.

| Role | Size / weight / tracking | Additional treatment |
| --- | --- | --- |
| Wordmark | 15 px / 700 / `+0.24em` | Uppercase |
| Port numeral | 25 px / 600 | Tabular numerals |
| Live fraction | 22 px / 600 | Largest datum in the header |
| Sheet title | 19 px / 600 / `−0.02em` | Condensed display |
| Project name | 17.5 px / 600 / `−0.015em` | Primary row focal point |
| State and uptime | 12 px / 600 / `+0.1em` | Uppercase |
| Micro label | 10.5 px / 600 / `+0.18em` | Uppercase |
| Body and controls | 12 px / 400–600 | Sentence case |
| Description and mono | 11 px / 400 | Supporting or literal content |

### Website hierarchy: working extrapolation

The knowledge base explicitly requires the app scale to be enlarged for the web. The following is a **starting scale derived from the source**, to be validated in the website charter and real viewports rather than treated as an existing app token set.

| Website role | Family / weight | Desktop starting size | Small-screen starting size | Line height / tracking |
| --- | --- | ---: | ---: | --- |
| Hero display | Barlow Condensed 600 | 72–88 px | 46–56 px | 0.95 / `−0.02em` |
| Section display | Barlow Condensed 600 | 44–56 px | 34–42 px | 1.0 / `−0.02em` |
| Subsection title | Barlow Condensed 600 | 28–34 px | 25–30 px | 1.05 / `−0.015em` |
| Lead sentence | Atkinson Next 400 | 20–22 px | 18–20 px | 1.45 / normal |
| Body | Atkinson Next 400 | 17–18 px | 16–17 px | 1.55 / normal |
| Button and navigation | Atkinson Next 600 | 16 px | 16 px | 1.25 / normal |
| Caption and metadata | Atkinson Next 400 | 14 px | 14 px | 1.45 / normal |
| Section index and data label | Barlow Condensed 600 | 12 px | 11–12 px | 1.2 / `+0.1em`, uppercase |
| Micro eyebrow | Barlow Condensed 600 | 11–12 px | 11 px | 1.2 / `+0.18em`, uppercase |
| Command or checksum | Atkinson Mono 400 | 14–15 px | 13–14 px | 1.55 / normal |

Hierarchy comes from **scale, condensation, weight and tracking**, not extra colours. Headings remain real text, never text baked into screenshots.

Use `font-variant-numeric: tabular-nums` for ports, counts, versions, file sizes, timings and checksums where supported. The source documents verify equal widths for `1111` and `0000` in Barlow Condensed 500, 600 and 700 when tabular numerals are enabled.

## 4. Shape, borders and elevation

### Surface grammar: Hairline Architectural

| Element | Radius | Treatment |
| --- | ---: | --- |
| Product shell / major framed object | 4 px | 1 px outline, flat fill |
| Popover, notice and dialog | 3 px | Elevated surface, crisp outline |
| Button, field and small control | 2 px | Square-leaning geometry, no pill shaping |

- Borders are **1 px**, architectural and usually full-width.
- Use `--border-subtle` by default and `--border-strong` for emphasis.
- There are **no general drop shadows**. The faint contact shadow already baked into the floating product screenshots is the only recorded exception.
- Do not add shadows around screenshots, cards, sections or buttons.
- No glass, backdrop blur, soft floating card stacks, large `rounded-xl` containers or fully rounded pill buttons.
- The collapsed product pill is a specific product form, not a licence to make every badge or control pill-shaped.
- **Recorded website exception:** the owner requested a glass navigation bar. It alone may use a bounded 18px backdrop blur after the page scrolls; it keeps a tinted 88% canvas surface, a hairline border and no shadow.

## 5. Layout and density

### Product geometry visible in the references

| Element | Source dimension / rhythm |
| --- | --- |
| Expanded product | 360 × 556 px panel inside a 372 × 568 px transparent window |
| Window clear margin | 6 px on every side |
| Collapsed product | 52 px tall inside a 372 × 64 px transparent window |
| Row port rail | 60 px, left aligned |
| Product gutters | 14 px |
| Service line | 3 px tall; one segment per project; 2 px gaps |

The app achieves density through **tight columns, large aligned numerals, short labels and ruled rows**, while retaining enough vertical room for name, state and path to scan independently. Standard content is not boxed individually. Headers and footers anchor the panel; unused space remains plain canvas.

### Website composition

- **Asymmetry is structural.** The primary hero uses copy on the left and the product panel on the right, with the panel as the visual focal point. The supplied hero composition reserves roughly the left 60% for copy.
- Give each section **one dominant idea or image**, not several equal-weight cards.
- Organise steps and features as **full-width timetable rows** with a narrow left rail for port-like indices, a strong condensed title and a restrained explanation.
- Use horizontal rules to create section and row boundaries. Let typography and alignment do most of the separation.
- Keep page-level negative space generous around the dense product screenshots; do not reproduce the app's compact type sizing in marketing copy.
- A left editorial/index rail and unequal content columns are preferred to a centred, uniform card grid.
- Avoid a centred hero with a floating pill badge, twin centred buttons and three identical icon cards.
- Keep the primary Download action visually singular. Secondary actions should read as quieter text or hairline actions, not an equally weighted competing button.

### Responsive density

- Desktop sections may use asymmetric split layouts; small screens collapse to one reading column without centring every element by default.
- At **375 px** viewport width, use **16 px page gutters**. A product panel can display at roughly 343 px wide, about 92% of native size.
- Pills may run the available content width.
- Replace three-panel compositions with a **single panel** on phones; the three-screen arrangements become unreadable at small sizes.
- Preserve alignment of the numerical rail and section labels as layouts reflow. Do not turn each row into an independent soft card.

## 6. Component language

### Actions

- **Primary:** flat amber fill, `accent-fg` text, 2 px radius; amber-hover on hover.
- **Secondary:** quiet text, underline or 1 px hairline treatment in primary/secondary text; never a second filled accent colour.
- **Localhost / Open action:** amber text or amber outline, using the northeast arrow where appropriate.
- **Destructive:** rust text and/or a fine rust outline; reserve for actual destructive operations.
- **Focus:** visible **2 px amber `:focus-visible` ring**, with sufficient offset to remain clear against the dark canvas.
- Hover and active fills use the subtle bone washes; avoid dramatic lifts, scaling or shadow transitions.

### Fields and data

- Fields sit in `--bg-well` with a fine outline and 2 px radius.
- Labels use condensed uppercase micro type; entered values use Atkinson Next.
- Ports, commands and URLs follow their semantic type roles rather than making the entire form monospace.
- Detection summaries use a recessed row, concise inline details and amber only for the actionable/port datum.

### Rows and lists

- Full-width hairline separators; no enclosing card per item.
- Large port at left, condensed project name in the middle, state and supporting details beneath it, actions at right.
- Running and Starting states retain their lamp geometry and words; Stopped uses an open lamp; Failed includes the actual error and next action.
- Error copy is specific and plain, with a direct logs or recovery action.

### Menus, notices and dialogs

- Use `--bg-elevated`, a crisp border and the 3 px overlay radius.
- Menus retain short sentence-case labels, compact icons and a single rule before destructive actions.
- Notices pair an operational icon with a concise message and one clear action.
- Modal content sits above the scrim without blur or ornamental elevation.

### Service line

The line is a signature motif, not a generic progress bar:

- 3 px tall, one segment per project, 2 px gaps.
- Running: sage; Starting: amber pulse; Stopping: amber at 45%; Failed: rust; Stopped: bone at 12%.
- Empty board: one bone segment at 8%.
- On the website, a page-level version runs along the top of the header: one segment per section. The current section is amber (focus), read sections are bone at 40% and the rest bone at 12%. Sage and rust are never used there, because no server is behind it.

## 7. Brand mark and iconography

### Mark

- Use the supplied SVG assets; do not redraw or substitute the mark.
- The squared G references a split-flap character; its crossbar is the single amber lamp.
- Frame: `text-primary` on dark. Lamp: amber for identity. Other lamp colours only explain operational state.
- At **28 px and larger**, use `gantry-mark.svg` with the split-flap slot and its built-in padding.
- Below **28 px**, use `gantry-mark-small.svg` with the solid post.
- Wordmark: `GANTRY`, Barlow Condensed 700, uppercase, `+0.24em` tracking.
- Never make the identity mark multicolour, gradient-filled, glowing or a generic icon-pack glyph.
- Clear space and a broader minimum-size specification remain charter decisions; do not improvise conflicting variants.

### Icons

- Use **Lucide** geometry consistent with the app.
- Stroke weight approximately **1.7–2.4**, scaled for optical consistency.
- Icons support actions; they do not replace clear labels where confusion is possible.
- No emoji, glyph-character icons, sparkles, placeholder avatars or decorative icon bubbles.

## 8. Motion

Motion communicates a server transition, not delight for its own sake.

| Moment | Specification |
| --- | --- |
| Starting lamp | Opacity 1 → 0.38 → 1; 1.4 s; ease-in-out; repeats |
| Starting ring | Scale 0.68 → 1.35; opacity 0.85 → 0 by 70% of cycle; 1.7 s; `cubic-bezier(0.22, 1, 0.36, 1)`; repeats |
| Ready split-flap flip | `perspective(160px) rotateX(-88deg)` and opacity 0.2 → flat; 300 ms; `cubic-bezier(0.2, 0.7, 0.2, 1)`; once |
| Notice | 160 ms short fade and slide |
| Sheet | 150 ms short fade and slide |
| Menu | 100 ms short fade and slide |

Port numerals flipping once on entry is an optional website extrapolation. Avoid bouncy motion, parallax spectacle and continuous decorative animation. `prefers-reduced-motion` removes all non-essential animation, including pulses, flips and entrance movement.

### Implemented website motion layer (version 2, 29 November 2026)

The full specification is in `DESIGN.md` §6. In short:

- **Split-flap:** the hero headline, the departure-board ports and framework names, the release version and remarks, and the footer line flip into place once. The real text stays in the page throughout; the flaps are an aria-hidden overlay.
- **Real interface, replayed:** "Press play" flips between real screenshots of one project (Stopped, Starting, Running). An enlarged service-line segment marks a port check every 500ms, and the app's own notice follows. The fold demo collapses the board into its pill. The failure log arrives line by line.
- **Hotspots:** transparent buttons sit exactly over the buttons inside the screenshots, so visitors press the app's own play, stop, collapse and View logs controls.
- **Page devices:** a 3px service line in the header shows where you are on the page. The mark's lamp lights once the board has powered on. Section rules draw left to right, and headline words rise out of a mask.
- **Unchanged exceptions:** the hero's 12%-amber pointer light and the 88% glass header after scrolling, both owner-requested.
- **Limits:** no bounce, parallax or looping decoration. The only repeating motion is a Starting state while it is Starting. Reduced motion shows every final state at once, and the demos still change state on click.

## 9. Product imagery

- Use only images marked **Page** or **Optional** in `knowledge base/04-screenshots.md`; Reference images contain known crop or rendering issues.
- Place transparent panels and pills on the dark brand surfaces. Their 6 px transparent margin and faint contact shadow are intentional.
- Do not redraw the product in HTML with invented states for marketing imagery.
- Do not add browser or laptop frames, 3D perspective, extra shadows or floating glow effects.
- Serve WebP or AVIF derivatives, retain PNG masters and provide explicit width and height.
- Lazy-load below-the-fold imagery; keep the hero asset immediately available.
- Begin alt text from the supplied screenshot catalogue. Headlines and essential copy remain outside images.
- The **Local and private** section may use `panel/17-settings-storage.png`. It shows “Local storage ready”, the local data-file path and “Projects and preferences stay on this machine.” It also displays version 0.1.0, so regenerate it if the release version changes.

## 10. Voice, local storage and privacy

The interface and page use short, plain, factual language. Signage-style headings favour nouns, numbers and verbs; body copy uses complete sentences. Errors name what happened and the next action.

Avoid hype, exclamation marks, invented user evidence and decorative microcopy. This restraint is part of the visual system: fewer words allow the ruled layout and numerical hierarchy to remain legible.

### Current storage model for website copy

- The **portable download and Store package** save projects and settings to the local file `%APPDATA%\Gantry\gantry-data.json`; logs are kept in the same app-data folder. There is **no database to install** for these builds when publishing a build that includes the storage fix dated 28 November 2026 or later.
- Under default settings, “Your project list, settings and logs stay on your PC” is supported. A custom `GANTRY_MONGO_URI` can instead send project data to a remote MongoDB server, so privacy wording must remain scoped to default settings.
- Deleting the portable `.exe` leaves `%APPDATA%\Gantry`, including its data and logs, in place.
- Development and unpacked builds still use MongoDB. `GANTRY_STORAGE=mongo` or `GANTRY_STORAGE=file` overrides the build default; existing MongoDB project lists are not migrated automatically.
- Do not advertise a conventional installer until its storage rule has been extended: an installed copy is not currently recognised as a portable download and would otherwise expect MongoDB.
- Do not turn the storage fix into “No setup” or “just download and run”. Windows, Node.js and the user's package manager are still required.
- A fresh release build has not yet been published. Keep the Download action unavailable until that build exists and has been tested on another PC; the storage blocker itself is fixed.

When pointing to the storage screenshot, preserve the app's exact wording: **“Local storage ready”** and **“Projects and preferences stay on this machine.”**

## 11. Non-negotiable summary

1. Dark olive-ballast surfaces; aged-paper text; one amber signal.
2. Sage and rust remain operational, never decorative.
3. Barlow Condensed for signage, Atkinson Next for sentences, Atkinson Mono for literals.
4. Hairline Architectural surfaces: 1 px rules, 2–4 px radii, flat fills.
5. Asymmetric, timetable-like layouts with one focal point per section.
6. Dense product data inside spacious editorial page composition.
7. State always combines text, shape and colour.
8. Visible keyboard focus, AA contrast and reduced-motion support.
9. Real supplied product imagery only; no frames, tilts, glow or fabricated states.
10. No generic SaaS hero/card formula, purple gradients, glass, soft card stacks or ornamental motion.

## Source references

- `knowledge base/01-product.md` — product form, audience and principles
- `knowledge base/02-features-and-claims.md` — operational meaning behind states and content
- `knowledge base/03-brand.md` — palette, contrast, type, surfaces, mark and motion
- `knowledge base/04-screenshots.md` — image dimensions, provenance and publication rules
- `knowledge base/05-landing-page-brief.md` — website composition, accessibility and responsive requirements
- `knowledge base/06-copy-bank.md` — voice, approved draft wording and local-storage copy
- `knowledge base/07-release-readiness.md` — fixed MongoDB requirement, storage defaults and remaining release blocker
- `knowledge base/assets/gantry-tokens.css` — token values and font stacks
- `reference screenshot/` — 17 panels, 4 pills, 8 details and 3 compositions inspected for visual extraction
