# Microsoft Store listing: ready to paste

Partner Center > your app > Submission > Store listings (English, US). Character limits are Partner Center's.

## Product name

```
Gantry
```

If "Gantry" is unavailable, reserve a variant (for example `Gantry: Dev Server Launcher`) and use the same text here.

## Short description (max 100 characters)

```
Start, stop and open your local Node dev servers with one click, from a small always-on-top panel.
```

## Description (max 10,000 characters)

The first line is deliberate. Store policy 10.2.4 allows a product to depend on software it does not bundle only if the dependency is disclosed at the beginning of the description, so keep it first.

```
Requires Node.js. Gantry runs your project's own scripts, so Node.js and your package manager (npm, pnpm, yarn or bun) must already be installed on your PC.

Gantry is a small, always-on-top panel for the Node projects on your PC. Add a project once, then start its dev server, see exactly when it is ready, and open it in your browser with one click. No terminal window to hunt for, no command to remember.

ONE CLICK FROM IDLE TO RUNNING
Press play on a project. Gantry starts the right command, watches the port, and turns the row live the moment the server answers. The port number becomes the link to your running project.

A DEPARTURE BOARD FOR YOUR PROJECTS
Every project is a row: its port, its name, its state and how long it has been running. A segmented line along the top of the panel shows the whole board at a glance, even when the panel is collapsed to a thin pill.

IT FINDS THE DETAILS, YOU STAY IN CONTROL
Pick a folder and Gantry reads package.json to find the package manager, script, port and URL. Every detail can be changed, and a custom command handles anything unusual.

STOPS CLEANLY
Stopping a project ends its whole process tree, including child processes. Quit Gantry and nothing is left running in the background.

FAILURES EXPLAIN THEMSELVES
Port conflicts, crashes and slow starts say what happened and what to do next. Open the live log with one click.

STAYS OUT OF THE WAY
A compact panel or a slim pill that never steals focus. A global shortcut (Ctrl+Alt+Space) shows and hides it, the tray icon's lamp shows the state of the whole board, and optional notifications tell you when a server is ready or has stopped.

PRIVATE BY DESIGN
Everything stays on your PC. Gantry has no account, no analytics and no tracking. It only talks to the localhost ports you configure.
```

## Features (up to 20 bullets)

```
One-click start, stop and open for local dev servers
Reads package.json: package manager, script, port and URL
Live status, uptime and logs for every project
Collapses to a slim pill with a segmented service line
Stops the whole process tree and leaves nothing running on exit
Global shortcut (Ctrl+Alt+Space) and a status-aware tray icon
Desktop notifications when a server is ready or stops
Works with npm, pnpm, yarn and bun
Everything stored locally: no account, no tracking
```

## Search keywords (up to 7, each up to 30 characters)

```
dev server
localhost
node launcher
npm
developer tools
project launcher
process manager
```

## What's new in this version

```
First release of Gantry.
```

## Category and properties

- Category: **Developer tools**
- Privacy policy URL: the public URL where you host `store/PRIVACY.md`
- Website / support: your repository or contact page (optional but recommended). A sponsor link (GitHub Sponsors, Ko-fi) can go here or in the README. If you ever add one inside the app, note the third-party payment use in Partner Center (Store policy 10.8.2).
- System requirements: Windows 10 version 1809 or later; Node.js installed (recommended text: "Requires Node.js")
- Age rating (IARC questionnaire): the app has no violence, sexual content, language, gambling, user-generated content or data sharing. Answer "no" to everything; the result is the lowest rating.
- Pricing: Free, with no in-app purchases in v1.0. Availability: all markets. A paid add-on can come later: a non-game PC app may use the Store purchase API or a declared third-party processor (Store policy 10.8.1).

## Images

| Slot | File |
| --- | --- |
| Screenshots (1920x1080, at least one required) | `store/screenshots/*.png` |
| App tile icon, 1:1 (300x300) | `store/listing/app-icon-300x300.png` |
| Box art, 1:1 (1080x1080) | `store/listing/box-art-1080x1080.png` |

Captions are optional. Suggested: "The board: every project, its port and its state", "Live logs for the project you pick", "Settings: shortcut, startup and notifications".

## Restricted capability: runFullTrust (paste into "Submission options")

electron-builder always adds the `runFullTrust` capability to the package, and Microsoft approves it case by case. Once Partner Center sees the package it asks, on the Submission options page, how the product uses it. The review can add some time to certification. Paste:

```
Gantry is a packaged desktop (Win32) application built with Electron. It declares runFullTrust because its one job is to start and stop the user's own local development servers. It runs the launch command the user configured for a project (for example "npm run dev") with the Windows command shell, watches that project's localhost port, reads the program's output for its log view, and ends the whole process tree with the Windows "taskkill" tool when the user stops it or quits Gantry. It also registers a global keyboard shortcut and a system tray icon. An AppContainer (UWP) app cannot start arbitrary programs from the user's own folders or end their process trees, so the product cannot work without full trust.

Gantry declares no other restricted capability. It does not elevate, does not install or download software, and does not change system settings. It makes no network connections except to localhost ports the user configures. It reads a project's package.json, config files and .env files only to suggest a name, command and port when the user adds that project, and it never modifies project files.
```

## Notes for certification (paste into "Notes for certification")

```
Gantry starts and monitors local Node.js dev servers, so testing needs Node.js (https://nodejs.org, LTS) installed on the test PC. It is a tray application: closing the window hides it to the system tray; use the tray icon's menu > "Quit Gantry" to exit. Show/hide shortcut: Ctrl+Alt+Space.

Quick test with a tiny sample project (2 files, no dependencies):

1. Create a folder, e.g. C:\gantry-demo, containing these two files.

package.json:
{
  "name": "gantry-demo",
  "version": "1.0.0",
  "private": true,
  "scripts": { "dev": "node server.js --port 3000" }
}

server.js:
const flag = process.argv.indexOf('--port')
const port = flag > -1 ? Number(process.argv[flag + 1]) : 3000
require('http')
  .createServer((req, res) => res.end('Hello from the Gantry demo project'))
  .listen(port, () => console.log(`Demo server ready on http://localhost:${port}`))

2. In Gantry choose "Add project", press "Browse", and select that folder. The command, port (3000) and URL are filled in automatically. Choose "Add project".
3. Press the play button on the new row. The row shows STARTING, then RUNNING, and the port number 3000 turns into an amber "Open" link. Click it: the default browser opens http://localhost:3000 and shows the sample text.
4. Press the stop button. The row returns to STOPPED.

If Node.js is not installed on the test PC, pressing play on a project shows "npm was not found. Install Node.js, then restart Gantry." on the row, and the log view explains it. The app does not crash or hang. Gantry declares the runFullTrust capability; the justification is on the Submission options page.

The app makes no network connections other than to localhost ports configured by the user. No account or sign-in is needed. "Start with Windows" is managed by Windows (Settings > Apps > Startup).
```
