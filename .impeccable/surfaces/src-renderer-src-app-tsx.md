---
version: 1
slug: "src-renderer-src-app-tsx"
primary_target: "src/renderer/src/App.tsx"
related_targets: []
---

# Starter — floating launcher panel

Surface: the always-visible Windows app panel, collapsed pill and expanded project board.
Visitor mode: Operate.

## Audience and job

A solo developer working on several local Node projects. They want to start a dev server, know when it is reachable, open it, and stop it later without breaking focus for a terminal. The panel is glanced at dozens of times a day and used for seconds at a time.

## Scope

- Compact always-on-top window: 360px wide; 64px collapsed, 568px expanded.
- Project rows with state, port, uptime, start/stop, open, logs, edit/remove.
- Add/edit/settings/logs views inside the panel.
- Status is readable by text and shape as well as colour.
- Standard, familiar controls throughout; no custom navigation model.

## Direction contract

THESIS: A compact departure board for the projects on this machine. The state of every server is swept in one glance along a segmented service line at the panel's top edge; each row is a dense, aligned service entry. Refuses the generic rounded-card list and the terminal costume.

OWN-WORLD: Warm ink ground (#13140F, near-opaque), bone text (#F0E9D8), stone secondary (#A6A394), amber for ports, focus, and starting (#F0B458), sage for live (#9CCB8B), rust for failure (#E07A5F). DIN-condensed Bahnschrift for the wordmark, ports, clocks and micro-labels; Segoe UI Variable for controls and prose. One hairline rule system, 8–12px control radii, no cards, no gradient text. The glass is functional: a floating instrument over the desktop, not a decorative blur.

STORY: The developer sees what is live, what is waking up, and what failed. They press play on a row, watch its segment fill and its port become a link, open the project, and come back later to stop it. Failures name the cause and the next action.

FIRST VIEWPORT (expanded): top-edge service line segmented by project state; 52px header with a small original grid mark, STARTER wordmark, live fraction, settings and collapse controls; a 24px PROJECT / PORT column rule; rows of project name, command, state, port and three compact actions; a footer with Add project and one contextual bulk action. Collapsed: a 360×64 pill with the wordmark, the same service line, live count and expand chevron. Empty state replaces the rows with one geometric board mark and a single Add project action.

SIGNATURE MOVE: The service line. Each project owns one segment; stopped segments are a faint hairline, starting segments pulse amber from left to right, running segments are solid sage, failures are rust. A segment's completion and the port badge becoming an amber link happen in one coordinated readiness moment.

FORM: Transit departure board, applied only through type, palette, density and the service line. User-pinned dark translucent panel. seed: none (user-pinned direction).

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance.
