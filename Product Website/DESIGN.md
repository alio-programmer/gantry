# Gantry Website Design Charter

Version 2, 29 November 2026. Written before the redesign code, per the UI protocol. The binding visual
system stays `DESIGN_SYSTEM.md`; this file records the website's own decisions.

## 1. Anchor

A **night departure board under a signal gantry**, read with Swiss-timetable discipline. Version 1
showed the board only inside screenshots. Version 2 makes the page itself behave like the board:

| Board | On the page |
| --- | --- |
| Split-flap characters | Headline, port numerals and remarks flip into place, once |
| Platform rail | Big condensed port numerals at the left of ruled rows |
| Service line | 3px segmented line along the header: one segment per section |
| Signal lamp | The mark's amber lamp lights when the page has loaded |

## 2. Palette and contrast

Only the supplied tokens (`knowledge base/assets/gantry-tokens.css`). No new hues, no light theme.
Surfaces alternate **well `#0d0e09`** and **canvas `#14150f`** by section. Text: primary `#f0e9d8`,
secondary `#b4b1a2`, muted `#928f82`. Amber `#efb45a` means action, focus, the live link or Starting.
Sage `#9ccb8b` means a server that answers. Rust `#e8836a` means a failure.

WCAG 2.x ratios computed from the tokens (body text needs 4.5:1):

| Text on | Primary | Secondary | Muted | Amber | Sage | Rust |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Well | 16.01 | 9.00 | 5.97 | 10.47 | 10.45 | 7.28 |
| Canvas | 15.17 | 8.52 | 5.66 | 9.92 | 9.90 | 6.89 |
| Wash-active on canvas `#282821` | 12.26 | 6.89 | 4.57 | 8.01 | 8.00 | 5.57 |
| Glass header, worst case `#2e2e27` | 11.30 | 6.35 | **4.21** | 7.39 | 7.37 | 5.13 |

Muted fails on the glass header, so all header text is secondary or brighter. On-amber text is
9.84:1. The idle lamp `#6f6d62` is a non-text graphic (3.53:1 on canvas, above the 3:1 floor).

## 3. Type

Unchanged families and roles, self-hosted through Fontsource: **Barlow Condensed** 500/600/700 for
signage (headings, ports, states, labels), **Atkinson Hyperlegible Next** for sentences, **Atkinson
Hyperlegible Mono** for literal commands, paths and log text only. Tabular numerals for every port,
version, time and count.

| Role | Size |
| --- | --- |
| Hero headline | 56px phone → 104px desktop, −0.025em, line-height 0.92 |
| Section headline | 40px → 64px, −0.02em |
| Board numerals (ports, version) | 34px → 48px, 600 |
| Lead | 19px → 22px |
| Body | 16px → 18px, 1.55, 65ch max |
| Labels | 12px Barlow 600, +0.18em, uppercase |

## 4. Surface grammar: Hairline Architectural

1px full-width rules, flat fills, radii 4px (stages, frames), 3px (overlays), 2px (controls). No
shadows, cards, gradients or blur.

Recorded exceptions:
- the contact shadow baked into the transparent product PNGs;
- the owner-requested glass header (88% canvas, 18px blur, only after scrolling);
- the owner-requested amber pointer light in the hero (12% amber radial). It is hidden on touch and
  under reduced motion.
- the owner-requested LED power-on of the hero board (8 December 2026): a canvas of amber LED dots,
  then a 6px blur that clears as the screenshot resolves out of them. It plays once and is skipped
  under reduced motion.

## 5. Layout rhythm

Content frame up to 1360px, gutters 16px (phone) to 56px. Each section has one focal object and an
asymmetric split, alternating sides:

1. **Hero:** headline left, live board right, sized to their content and centred as one pair: copy
   track 35rem, board as large as the viewport height allows (up to 476px), gap 64–144px. A wide
   frame puts its spare width in the outer margins, not between copy and board, so on large screens
   the hero sits up to about 120px inside the edges the other sections use: less on shorter windows,
   none below about 1100px wide, where the pair fills the frame. (Changed 8 December 2026:
   the old 7:5 split left a 360–500px empty gap between the copy and the board.)
2. **Press play:** legend left (5), replay stage right (7). This is the page's main interaction.
3. **It finds the details:** departures board left (7), Add screen right (5).
4. **Failures:** wording left (5), failed row and streaming log right (7).
5. **Stays out of the way:** fold demo left (5), controls and tray lamp right (7).
6. **Private by design:** statement and data path left (7), Settings screen right (5).
7. **Download:** one full-width departure line, then requirements (7) and release panel (5).
8. **FAQ:** sticky heading left (4), questions right (8).

Phones stack every split into one left-aligned column. No three-screen compositions on phones.

## 6. Motion

**Thesis:** the board powers on once, then the visitor drives it. Motion shows a server changing
state; there is no decoration for its own sake.

| Moment | Trigger | Spec |
| --- | --- | --- |
| Split-flap headline | page load | Blank board; each letter flips through 2–5 letters of similar width. 18ms stagger, 60–120ms per flap. The real text replaces the overlay with a 160ms crossfade. |
| Board power-on (owner-requested) | page load, once the board is a quarter in view | The board's footprint becomes a dim amber LED matrix (6px pitch). Random LEDs flicker on in 55ms steps while the screenshot decodes, rows latch top row first into an LED picture sampled from the screenshot, then the real screenshot sharpens out of the dots (blur 6px → 0, 520ms). About 1.4s. On a slow connection the noise runs for up to 6s, then the screenshot fades in as it arrives. It is never held back more than 8s, even when the browser slows or pauses frames. |
| Mark lamp | after the headline | Idle grey to amber-hover to amber, 520ms, once. |
| Press play | visitor click | Real row screenshots flip Stopped → Starting → Running (420ms flap). Probe ticks every 500ms on an amber service-line segment, which turns sage when the port answers. The notice follows (160ms, the app's own timing). |
| Departures | 30% in view | Port digits flip per character and framework names flip as whole words, top row first. |
| Log stream | in view, or View logs | The log output appears in 14 steps over 1.1s. |
| Fold | 60% in view, or chevron | The board folds into its pill (clip 760ms) and the Esc keycap presses. |
| Section headlines | in view | Words rise out of a mask, 40ms apart. The section rule draws left to right. |
| Header service line | scroll | The current section is amber, read sections bone 40%, the rest bone 12%. |

Easing: `cubic-bezier(0.22, 1, 0.36, 1)` for entrances. Flaps ease in as they fall and ease out as
they land. No bounce, no parallax and no looping decoration. The only repeating motion is a
Starting state, and only while it is Starting.

Reduced motion: every flip, fold, stream and reveal shows its final state at once. The demos still
change state on click.

## 7. Audit of version 1 against the protocol

| Rule | Version 1 | Version 2 |
| --- | --- | --- |
| Swap test | Seven sections shared one shape: heading left, paragraph right. With the screenshots swapped out, it could be any dark SaaS page. | Board devices (flaps, platform rail, service line, lamp) are part of the page itself. |
| Silhouette | Equal-weight sections; the key idea ("the port is the door") was two small images. | One focal object per section; the port idea is the interactive replay. |
| Motion with purpose | Generic 16px fade-ups; the 0→500 count-up showed nothing real. | Every motion maps to product behaviour: start, probe, answer, fold, stream. |
| Container overuse | A boxed release card and a boxed detection image. | One framed stage per interaction; facts sit on ruled rows. |

## 8. Finish checklist

Desktop 1440 and 1000, phone 390, reduced motion, keyboard focus on every hotspot. Real build. No
console errors. Silhouette, swap and detail checks repeated on the finished page.
