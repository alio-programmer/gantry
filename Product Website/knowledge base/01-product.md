# 01 · Product

Sources: `PRODUCT.md`, `README.md`, `package.json`, `src/shared/constants.ts`.

## In one sentence

Gantry is a small, always-on-top Windows panel that starts, stops and opens your local Node
dev servers with one click.

## The user

- A solo developer on Windows who switches between several local Node projects in a day.
- Often runs two or three at once and needs their states visible at a glance.
- Uses the panel in short bursts, next to an editor and a browser. Dim ambient light is an
  assumption recorded in `PRODUCT.md`.

One person per machine. No teams, accounts or sharing.

## The job

Get a project's dev server running and open in the browser, without hunting for a terminal,
remembering the package manager or typing a command.

**Success:** a stopped project becomes a running, opened localhost page in one click, with no
doubt about what is running.

## Positioning

A persistent launchpad tied to the user's own list of projects. It is not a terminal, an
editor sidebar or a process explorer. What sets it apart is the combination:

1. A notification-panel form: afloat, small, always available.
2. A one-click server life cycle.
3. Saved launch details for each project: folder, package manager, script, port, URL.

## Product principles (use them to judge page ideas)

1. **One click from idle to running.** Remove terminal recall, do not just move it.
2. **Glanceable truth.** State, port and activity are readable in under a second.
3. **Stay out of the way.** Compact by default, quiet unless a project needs attention.
4. **Detected defaults are suggestions.** The user can override every launch detail.
5. **Fail visibly and recoverably.** Say what happened and what to do next.

## Name and mark

A **gantry** carries signals and departure boards over many tracks at once. Gantry carries the
state of many servers over one machine. The mark is a squared G cut like a split-flap
departure-board character. Its crossbar is the lit amber lamp.

## Shape of the product

| Part | Detail |
| --- | --- |
| Expanded panel | 360×556 px panel inside a 372×568 window (6 px transparent margin) |
| Collapsed pill | 52 px tall, in a 372×64 window |
| Presence | Always on top, no taskbar button, lives in the system tray |
| Screens | Board, Add project, Edit project, Logs, Settings, plus the empty first-run state |
| Theme | Dark only |

## Facts for the page

| Fact | Value |
| --- | --- |
| Platform | Windows 10 version 1809 or later, and Windows 11. No Arm64 package. |
| Needs | Node.js and the user's package manager (npm, pnpm, yarn or bun) on PATH. Gantry runs the project's own scripts. |
| Version | 0.1.0, not yet released |
| Price | The owner said on 24 November 2026 that they want it free. Confirm before publishing. |
| Licence | MIT, © 2026 Gaurav (`LICENSE`) |
| Interface language | English |

## Out of scope: do not let the page imply these

Remote servers, cloud sync, team accounts, Python or Docker presets, scanning folders for
projects, code editing, auto-update, Arm64, macOS and Linux.

## What we do not know

There is no user research, usage data, testimonial, rating or download count. **Do not invent
any.** Lines such as "which terminal was that server in?" are a reasonable framing drawn from
the job above, but they are not research findings and must not be presented as user quotes.
