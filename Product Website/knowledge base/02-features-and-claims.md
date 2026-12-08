# 02 · Features and claims

Checked against the source on 28 November 2026 by reading the code. The **Claim** column is
safe wording. **What really happens** keeps copy honest. File names are under `src/`.

## Core loop

| # | Claim | What really happens | Source |
| --- | --- | --- | --- |
| F1 | Start a dev server with one click | Runs the project's saved launch command in its folder, through the Windows shell. | `main/process-manager.ts` |
| F2 | Know the moment it is ready | Checks the project's port every 500 ms. The row turns Running when the port answers. After 2 minutes with no answer: "No response on port N after 2 minutes. Check the logs." A project with no port counts as ready after 1.2 s if still alive. | `main/process-manager.ts` |
| F3 | The port number becomes the link | "Open ↗" appears only while the server is running and has a URL. Before that the number is only a label. | `renderer/src/components/ProjectRow.tsx` |
| F4 | Opens your browser when ready | Needs both the global setting and the project's "Open when ready" switch. | `main/index.ts` |
| F5 | Catches a port clash first | If the port is taken, nothing is started: "Port 3000 is already in use." with an Open button. | `main/process-manager.ts`, `renderer/src/App.tsx` |
| F6 | Stops the whole process tree | `taskkill /T /F`, including child processes such as those from `concurrently`. | `main/process-manager.ts` |
| F7 | Nothing left running after you quit | Quitting stops every server, waiting up to 4 seconds. Closing the window only hides it to the tray. | `main/index.ts`, `main/window.ts` |
| F8 | Start all and Stop all | In the panel footer and the tray menu. | `renderer/src/App.tsx`, `main/tray.ts` |

## Adding projects

| # | Claim | What really happens | Source |
| --- | --- | --- | --- |
| F9 | Reads `package.json` for you | Package manager from the lock file (npm if none). Script preference: `dev`, `start`, `serve`, `develop`, `dev:client`, `dev:server`. Port, in order: a `--port` or `-p` flag in the script, the Vite, Astro or Nuxt config, a `PORT=` line in `.env` files, the framework default. | `main/detect.ts` |
| F10 | Recognises common frameworks | Next.js, Nuxt, SvelteKit, Astro, Remix, Vite, Create React App, Angular, Gatsby, NestJS, plus Express and Fastify (no default port). | `main/detect.ts` |
| F11 | You stay in control | Detected fields can be edited, and a custom command covers unusual cases. It warns when a script starts several processes, or when `.env` sets a port the framework ignores. | `main/detect.ts`, `renderer/src/views/AddEditView.tsx` |
| F12 | Works with npm, pnpm, yarn and bun | These are the four choices on the Add screen. | `shared/types.ts` |

Limits worth knowing: projects are added one folder at a time, each needs a readable
`package.json`, and only `localhost`, `127.0.0.1` or `::1` URLs are accepted and opened
(`main/ipc.ts`).

## Seeing what happens

| # | Claim | What really happens | Source |
| --- | --- | --- | --- |
| F13 | Every project's state at a glance | A row shows port, name, state (word, lamp shape and colour) and uptime. The header shows a live fraction such as 01/04 and the failure count. | `renderer/src/components/ProjectRow.tsx`, `BoardCount.tsx` |
| F14 | A service line along the top edge | One segment per project, in both the panel and the pill. | `renderer/src/components/ServiceLine.tsx` |
| F15 | Live logs for each project | Output appears in the log view with colour codes removed, up to 1,500 lines. After reopening Gantry, the last run can still be read (its most recent 600 lines at most). Copy and Clear buttons. | `main/process-manager.ts` |
| F16 | Plain-language failures | For example "Server exited with code 1." with a View logs link. If `node`, `npm`, `npx`, `pnpm`, `yarn` or `bun` is missing, the row says so and the Add screen warns early. | `main/toolchain.ts` |

## Staying out of the way

| # | Claim | What really happens | Source |
| --- | --- | --- | --- |
| F17 | Collapses to a slim pill | Wordmark, service line and live count. | `renderer/src/components/Pill.tsx` |
| F18 | Stays above other windows | Always on top, and remembers where you put it. | `main/window.ts` |
| F19 | Global shortcut | Ctrl+Alt+Space by default. It can be changed or turned off. | `main/hotkeys.ts` |
| F20 | The tray lamp shows the whole board | Red if anything failed, else green if anything runs, else amber if anything is starting, else unlit. Tray menu: show or hide, start all, stop all, settings, quit. | `main/tray.ts` |
| F21 | Windows notifications | When a server is ready or stops unexpectedly, only while the panel is hidden or not focused. Can be turned off. | `main/index.ts` |
| F22 | Launch at login | Available in the packaged app. Started this way, it opens as the collapsed pill without taking focus. "Start collapsed" covers normal launches. The Store build uses Windows startup settings instead. | `main/index.ts`, `main/window.ts` |
| F23 | No database to install | The portable download and the Store package save projects and settings to a local file, `gantry-data.json`. Publish only a build that includes this change (28 November 2026 or later). | `main/db.ts`, `main/index.ts` |

## Privacy claims

| Claim | Status |
| --- | --- |
| No account | Supported. There is no sign-in code. |
| No analytics, no tracking | Supported by code review. The packages listed under `dependencies` are `clsx`, `lucide-react`, `mongodb` and `zod`. React and the fonts are also built into the interface. None of these is an analytics library, and a search of `src/` found no analytics, telemetry, crash-reporting or updater code. |
| Your projects, settings and logs stay on your PC | True with default settings. The downloadable builds keep projects and settings in a local file, with logs in the same app data folder. If someone points `GANTRY_MONGO_URI` at a remote server, project data goes there. |
| Talks only to localhost | By code review, the app connects to the configured local ports, and to MongoDB only if that storage is chosen. **Not verified by watching network traffic.** Do that before making it a headline. |

## Do not say

| Do not say | Why |
| --- | --- |
| "No setup", "just download and run" | Node.js and a package manager are still required. |
| "Signed", "verified publisher" | The portable `.exe` is unsigned. |
| "Get it from the Microsoft Store" | Not submitted. `store/identity.json` still has placeholders. |
| "Updates itself" | There is no updater. |
| "Lightweight", about size or memory | It is an Electron app. The old portable build is about 113 MB, and memory use has not been measured. |
| "Mac", "Linux", "cross-platform" | Windows only. |
| "Runs any server", "Python", "Docker" | Node projects only. A custom command is an escape hatch, not a supported feature. |
| "Finds all your projects" | Added one at a time. There is no scanning. |
| "Zero config" | Detection is a suggestion. Some projects need the port or command edited. |
| User counts, ratings, quotes, logo walls | None exist. |
