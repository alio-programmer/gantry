# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

<!-- Windows and macOS desktop application built with Electron; the renderer is web technology. -->

## Stack

Electron + electron-vite + React + TypeScript + Tailwind CSS v4 (tokenised, default palette removed). Storage is pluggable behind one data layer (`src/main/db.ts`):

- **MongoDB** (`127.0.0.1:27017`, database `starter`): the default for development runs and unpacked builds, as before. Any build uses it with `GANTRY_STORAGE=mongo` or a Mongo URI.
- **Local JSON file** (`gantry-data.json` in the app's data folder): the default in the portable download, the Microsoft Store package and the packaged Mac app, where users have no database server. Also available anywhere with `GANTRY_STORAGE=file`.

## Users

The primary user is a solo developer on Windows or macOS who switches between several local Node projects during a working day. Their job is to get a project's dev server running and open in a browser without breaking focus to hunt for a terminal, remember the package manager, or type a command.

Assumption: one local user per machine; no team roles, accounts, or sharing.

## Product Purpose

A small floating panel that stays above other windows and lists the user's local Node projects. One click starts a project's dev server on localhost, shows when it is ready, and can open it in the browser. Stopping a project is equally direct, and any failure explains itself.

Success means a stopped project becomes a running, opened localhost page in one click, with no terminal window involved and no ambiguity about what is running.

## Positioning

A persistent, always-on-top launchpad tied to the user's own project registry, not a generic terminal, editor sidebar, or process explorer. Its mechanism is the combination of a notification-panel form factor, one-click server lifecycle, and a store of project-specific launch knowledge (folder, package manager, script, port, URL).

## Operating Context

- Windows 10/11 or macOS 13+ desktop, often alongside a code editor and a browser during development sessions.
- Projects are Node-based and live on local disk; multiple dev servers may run at the same time. Node.js and the user's package manager must be installed (Gantry runs the project's own scripts).
- Storage is local only: a local MongoDB service, or a JSON file in the app's data folder.
- The panel is used in short bursts throughout the day: start a server, check readiness, open it, stop it later.
- The user may keep two or three projects active at once and needs their states visible at a glance.
- Assumption: ambient light is typically dim during long coding sessions, so the panel is seen against a dark desktop.

## Capabilities and Constraints

Confirmed:

- Node projects only; added one at a time through a folder picker (no bulk scan).
- Detect package manager, runnable script, port, and URL from the project; every detected field remains editable, with a custom-command mode.
- Start and stop a project, including its whole child-process tree. Starting all or stopping all is available from the panel and the tray.
- Stop every running project when Gantry quits; no dev server is left orphaned in the background.
- Show lifecycle state (stopped, starting, running, stopping, error), port, elapsed run time, and recent logs.
- Check the configured port before starting, poll until the server is reachable, and optionally open the browser on readiness.
- Check that the package manager (or `node`) a launch command starts with is on PATH. If it is not, say so plainly on the row and in the log, and warn when the project is added, instead of showing the shell's own error. Commands that start with anything else are left to the shell.
- Desktop notifications on readiness and failure; global show/hide hotkey; tray icon whose lamp shows the state of the whole board; launch-on-login option.
- Dark, compact, always-on-top panel with a collapsed pill and an expanded project list.
- Single window; Windows and macOS targets (Linux is not packaged).
- Distributed three ways: a portable executable, a Microsoft Store package (`npm run dist:store`), and a universal macOS disk image (`npm run dist:mac`, built on a Mac or by the GitHub Actions workflow in `.github/workflows/build-mac.yml`).

Store flavour differences (detected at runtime through `process.windowsStore`, no separate build):

- "Launch at login" is replaced by a pointer to Windows Settings > Apps > Startup. A packaged app cannot register a login item through the Run key (it is virtualised inside the package), so the package declares a startup task, disabled by default, and Windows owns the switch.
- The AppUserModelID is left to the package identity so toast notifications attach to the app.

Mac differences (the same code, chosen at runtime through `process.platform`):

- A menu-bar app (`LSUIElement`): no Dock icon and no ⌘Tab entry. The menu-bar icon stays coloured because its lamp carries state (exception recorded in DESIGN.md).
- Default shortcut ⌃⌥⌘Space, because macOS keeps ⌃⌥Space for switching input sources. Shortcuts show and record with Mac symbols and physical keys.
- PATH comes from the user's login shell at startup, because an app opened from Finder gets a minimal PATH and would not find Homebrew, nvm, fnm, Volta or bun tools.
- Stop sends SIGTERM to the server's process group, then SIGKILL after 3 seconds.
- The packaged app stores to the JSON file; launch at login is a macOS login item.

Explicitly out of scope for this version:

- Remote servers, cloud sync, team accounts, Python/Docker presets, bulk folder scanning, in-app code editing, auto-updates (the Store handles updates), and a Windows Arm64 package.

## Decisions

- **Name: Gantry** (replaces the working title "Starter"). A gantry carries signals and boards over many tracks at once; Gantry carries the state of many servers over one machine. The Microsoft Store search showed no app with that exact name when this was decided; the name is only secured once reserved in Partner Center (see `store/SUBMISSION.md`). The in-app name and the Store listing name can differ if it is taken.
- **Mark: a squared G cut like a split-flap departure-board character, with the crossbar as the lit amber lamp.** Chosen over a cantilever-arm mark (reads as a gallows) and a gate mark (reads as a torii). See DESIGN.md.
- **Storage: dual backend**, so the downloadable builds (portable and Store) work on a machine with no database server while the existing MongoDB workflow is untouched. The portable build moved to the local file on 2026-11-28, before the first website release, because it could not add a project on a PC without MongoDB.
- **macOS build added 2026-12-08** as the same Electron app, not a separate one. It ships as one universal `.dmg`, signed ad hoc until there is an Apple Developer ID, so each person approves it once in System Settings. It cannot be built on Windows: GitHub Actions builds it in the public repository `alio-programmer/gantry`, on an Intel Mac runner, because Apple-silicon runners twice failed to pick the job up on the first day.
- Internal identifiers kept for compatibility: the MongoDB database name `starter`, the `STARTER_*` environment variables (`GANTRY_*` takes precedence), and the `[starter]` marker in log files.

## Open decisions

- Store listing name if "Gantry" is unavailable in Partner Center.
- Whether to add an Arm64 package after the first Store release.
- Whether to pay for an Apple Developer ID ($99 a year) to sign and notarize the Mac app.
- Version number for the first public release (currently 0.1.0).

## Brand Commitments

- Name and mark above. One amber lamp is the whole identity; never multi-colour.
- The user explicitly asked for a notification-panel feel: afloat, lightweight, always available, unobtrusive.
- Fonts are OFL and self-hosted: Barlow Condensed, Atkinson Hyperlegible Next, Atkinson Hyperlegible Mono. Their licence text ships with the app in `THIRD-PARTY-NOTICES.txt` (`npm run notices`).

## Evidence on Hand

This is a greenfield product: no existing screens, brand assets, or user research beyond the owner's own workflow. Local projects such as Bug Board and Notes Buddy exist in the parent folder and serve as real test subjects, but they are not evidence for this product's interface.

## Product Principles

1. One click from idle to running. The panel should remove terminal recall, not just move it.
2. Glanceable truth. Every project's state, port, and recent activity is readable in under a second, without opening anything.
3. Stay out of the way. Compact by default, quiet unless a project needs attention, and never steal focus from the work.
4. Detected defaults are suggestions, not authority. The user can override every launch detail.
5. Fail visibly and recoverably. Port conflicts, crashes, and slow starts say what happened and what to do next.

## Accessibility & Inclusion

Baseline commitment: primary actions are keyboard reachable, focus is visible (2px accent ring on `:focus-visible`), status is communicated by text and shape in addition to color, and all text meets WCAG AA contrast against its surface (computed; see DESIGN.md). Type is never below 10.5px, and the body face (Atkinson Hyperlegible) is designed for legibility at small sizes. Motion respects `prefers-reduced-motion`.
