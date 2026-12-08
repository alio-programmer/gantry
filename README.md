<img src="build/logo.svg" alt="Gantry" width="88" align="left" />

# Gantry

A floating, always-on-top launchpad for local Node projects on Windows and macOS. It stays out of the way as a compact pill, expands into a departure-board of your projects, and starts, stops and opens dev servers with one click.

<br clear="left" />

## What it does

- **Floating panel**: a 360px notification-style panel that stays above other windows. Collapse it to a 52px pill that still shows every project's state in a segmented service line.
- **One-click servers**: start a project and Gantry polls its port until the server answers, then turns the row live and optionally opens the browser. The port numeral becomes the link to the running project.
- **Project discovery that stays editable**: choose a folder and Gantry reads `package.json` for the package manager, script, framework, port, and URL. Every field can be overridden; use a custom command when detection cannot know the answer.
- **Process control**: stop the whole process tree, including `concurrently`-style children, and read the last run's output in a log view.
- **Plain failures**: if Node.js or your package manager is not on `PATH`, the Add screen warns early and the project row says so ("npm was not found. Install Node.js, then restart Gantry.") instead of showing the shell's own error.
- **Desktop behaviour**: a tray icon (a menu-bar icon on a Mac) whose lamp shows the state of the whole board (unlit, live, starting, fault), a global show/hide shortcut (`Ctrl+Alt+Space` on Windows, `⌃⌥⌘Space` on a Mac), launch at login, and notifications when a project becomes ready or stops unexpectedly.
- **Local storage**: nothing leaves your machine (see [Storage](#storage)).

Servers are stopped when Gantry quits, so closing the app never leaves an unmanaged dev server behind.

## Requirements

- Windows 10 (1809) or 11, or macOS 13 (Ventura) or newer on Apple silicon or Intel
- Node.js 22.12 or newer to build and develop Gantry; to *use* Gantry you need Node.js and your package manager installed, because it runs your projects' own scripts
- For development only: a local MongoDB service at `127.0.0.1:27017`, or `GANTRY_STORAGE=file` to work without one (see [Storage](#storage)). The portable `.exe`, the Store package and the Mac app need no database.

## Run it

```powershell
npm install
npm run dev
```

This builds the Electron main and preload processes, starts the Vite renderer server, and launches the app. `npm run dev:ui` runs only the renderer in a browser against a mock backend (`?demo=1`, `?demo=empty`, `?demo=store`, `?demo=mac`, plus `&view=settings|add|logs`).

Other scripts:

```powershell
npm run typecheck        # TypeScript, main + renderer
npm test                 # detection, tool lookup, process lifecycle and file-storage tests
npm run build            # production bundles in out/
npm run preview          # preview the production build
npm run icons            # regenerate every icon, tile and listing image
npm run notices          # write build/THIRD-PARTY-NOTICES.txt (font and React licence texts that ship with the app)
npm run dist             # portable Windows exe in dist/
npm run dist:mac         # macOS disk image in dist/mac (runs on a Mac only; see macOS below)
npm run dist:store       # Microsoft Store package (.appx) in dist/
npm run dist:store:smoke # check the Store packaging pipeline with a throwaway identity
npm run store:screenshots # 1920x1080 Store screenshots from the real app (windows flash briefly)
```

The portable executable is unsigned; Windows SmartScreen may warn the first time it runs.

## macOS

The Mac app is one universal disk image, `Gantry-<version>-mac-universal.dmg`, that runs natively on Apple silicon and Intel Macs. Apple's packaging tools only run on macOS, so it cannot be built on Windows. There are two ways to build it:

- **On a Mac**: `npm install`, then `npm run dist:mac`. The image lands in `dist/mac/`, and the script prints its size and SHA-256.
- **Without a Mac**: push the repository to GitHub, open the **Actions** tab and run **Build macOS app** (pushing a tag such as `v0.2.0` runs it too). The workflow, `.github/workflows/build-mac.yml`, runs the type check and the tests on macOS, builds the image and attaches it to the run under **Artifacts** (it downloads as a `.zip` with the `.dmg` inside). GitHub-hosted runners are free for public repositories. For a private one, macOS minutes come out of the plan's included Actions allowance at about ten times the Linux rate (in December 2026, $0.062 a minute against $12 a month on GitHub Free).

To develop on a Mac without MongoDB, run `GANTRY_STORAGE=file npm run dev`.

### Opening it the first time

Without an Apple Developer ID the app is signed ad hoc but not notarized, so macOS asks each person to approve it once ([Apple: Safely open apps on your Mac](https://support.apple.com/en-us/102445)):

1. Open the disk image and drag Gantry to Applications.
2. Open Gantry. macOS says it cannot verify the app; close the alert.
3. Open **System Settings > Privacy & Security**, scroll down, choose **Open Anyway**, then confirm with **Open**.

After that Gantry opens like any other app. If macOS instead says the app "is damaged and can't be opened" and shows no Open Anyway button, clear the download flag it checks, but only for a copy you got from a source you trust:

```sh
xattr -dr com.apple.quarantine /Applications/Gantry.app
```

### Signing and notarizing (optional)

A Developer ID removes the approval step. It needs the Apple Developer Program, which costs $99 a year. Add these secrets to the GitHub repository, or set the matching variables before `npm run dist:mac` on a Mac:

| Repository secret | Variable on a Mac | Value |
| --- | --- | --- |
| `MAC_CERTIFICATE_P12_BASE64` | `CSC_LINK` | the Developer ID Application certificate exported as `.p12` (base64 for the secret; a file path also works locally) |
| `MAC_CERTIFICATE_PASSWORD` | `CSC_KEY_PASSWORD` | the `.p12` password |
| `APPLE_ID` | `APPLE_ID` | the Apple Account of the developer team |
| `APPLE_APP_SPECIFIC_PASSWORD` | `APPLE_APP_SPECIFIC_PASSWORD` | an app-specific password for that account |
| `APPLE_TEAM_ID` | `APPLE_TEAM_ID` | the 10-character team ID |

With the certificate alone the app is signed; with all five it is notarized too. On a Mac that has the certificate in its keychain, `CSC_NAME` (the certificate's name) can replace `CSC_LINK`.

### What is different on a Mac

- Gantry lives in the menu bar, with no Dock icon and no ⌘Tab entry, as it lives in the tray on Windows. Click the icon to show or hide the panel; right-click or Control-click it for the menu.
- The default shortcut is `⌃⌥⌘Space`, because macOS keeps `⌃Space` and `⌃⌥Space` for switching input sources.
- Launch at login adds a macOS login item (listed in **System Settings > General > Login Items**).
- An app opened from Finder does not get a terminal's PATH, so Gantry asks your login shell for it at startup. Tools installed with Homebrew, nvm, fnm, Volta or bun are found if a new Terminal window finds them. After installing Node.js, quit Gantry from its menu and open it again.
- Projects are kept in a file (see [Storage](#storage)); a Mac needs no MongoDB.

## Storage

Projects and settings live in one of two places, chosen automatically:

| Where it runs | Storage | Why |
| --- | --- | --- |
| Portable `.exe`, Microsoft Store package and the Mac app | a JSON file, `gantry-data.json`, in the app's data folder (on a Mac, `~/Library/Application Support/Gantry`) | people who download Gantry have no database server |
| Everywhere else (`npm run dev` on either system, an unpacked Windows build such as `dist/win-unpacked`) | MongoDB at `127.0.0.1:27017`, database `starter` | the original behaviour, unchanged |

Projects are not copied from one to the other. To keep using an existing MongoDB list with the portable `.exe`, set `GANTRY_STORAGE=mongo` for your Windows user. The portable build is recognised by a variable that electron-builder's portable launcher sets, and any packaged Mac build uses the file. If you add a Windows installer target, extend `resolveStorageKind` first, or the installed app will expect MongoDB.

Override with environment variables (`GANTRY_*` wins; the original `STARTER_*` names still work):

```powershell
$env:GANTRY_STORAGE = "file"                       # or "mongo"
$env:GANTRY_MONGO_URI = "mongodb://127.0.0.1:27017"
$env:GANTRY_MONGO_DB = "starter"
```

The file store writes atomically, serialises concurrent writes, and, if the file is ever unreadable, sets it aside as `gantry-data.corrupt-<timestamp>.json` and starts clean instead of failing to launch. The database is still named `starter` so an existing project registry survives the rename.

For the optional MongoDB integration tests:

```powershell
$env:STARTER_DB_TESTS = "1"
npm test
```

These use a temporary database (`starter_test_*`) and drop it when finished.

## Adding a project

1. Open the panel and choose **Add project**.
2. Pick a folder that contains a `package.json`.
3. Check the detected package manager, script, port, and URL. Fix anything Gantry guessed wrong.
4. Choose **Add project**, then press play on the row.

If a script starts more than one process (for example a `concurrently` root script), set the port you want Gantry to watch manually. Gantry can still start and stop the whole tree; it just needs the port to know when the app is reachable. A tiny sample project lives in `store/demo-project/`.

## Shortcuts and behaviour

| Action | Control |
| --- | --- |
| Show or hide Gantry | `Ctrl+Alt+Space` on Windows, `⌃⌥⌘Space` on a Mac (configurable in Settings) |
| Leave a view / collapse the panel | `Esc` or the chevron button |
| Open a running project | Its amber port numeral, or the row menu |
| View logs | The log icon on a row |
| Quit | Tray menu, Quit Gantry (on a Mac also `⌘Q` while the panel has focus) |

Closing the panel window (`⌘W` on a Mac) hides it to the tray or menu bar. The tray menu (right-click the menu-bar icon on a Mac) can show the panel, start or stop everything, open Settings, or quit.

## Architecture

```
src/
  main/       Electron lifecycle, window, tray, hotkeys, IPC, storage, process manager
  preload/    contextBridge API (no Node access in the renderer)
  renderer/   React UI, views, mock-backed browser demo
  shared/     Types, IPC channel names, constants, logo geometry (glyph.json)
scripts/      icon generator (dependency-free rasterizer), licence-notices writer, Store and Mac build scripts
store/        Microsoft Store identity, listing copy, privacy policy, demo project
.github/      the GitHub Actions workflow that builds the Mac app
```

- **Electron** owns the floating window, tray, notifications, and process lifecycle.
- **The renderer** never touches storage or the process manager directly. A whitelisted, zod-validated IPC API exposed by the preload script is the only bridge.
- **Storage** is one module (`src/main/db.ts`) in front of two backends (MongoDB, and `src/main/store.ts` for the file). If storage is unreachable, the panel explains the state and offers a retry; running processes are unaffected.
- **Log output** is written to the app's `userData/logs` directory and tailed into the panel, so the last run is still readable after reopening the app.
- **Servers are terminated on quit** with `taskkill /T /F` on Windows. On macOS each server runs in its own process group, which gets SIGTERM, then SIGKILL if anything is still running 3 seconds later. Either way all servers are stopped at once, and the app waits up to 4 seconds for them to end before exiting.
- **PATH on macOS**: an app opened from Finder only gets `/usr/bin:/bin:/usr/sbin:/sbin`, so at startup Gantry asks the login shell (`$SHELL -ilc`) for its PATH, gives up after 4 seconds, and adds the usual Homebrew, Volta and bun folders that exist (`src/main/shell-path.ts`). Windows apps inherit the user's PATH, so this does not run there.

## Design

`DESIGN.md` is the design charter: anchor, tokens, type, surface grammar, the audit of the previous design, the macOS adaptation, and the recorded exceptions. All colours are CSS variables in `src/renderer/src/styles.css`; the icon generator reads the same variables.

The mark is a squared G cut like a split-flap departure-board character, its crossbar the lit amber lamp. `npm run icons` renders the app icon, status-coloured tray icons, the macOS app icon (`build/icon.icns`) and menu-bar icons, the full Microsoft Store tile set (`build/appx`), the Store listing art (`store/listing`) and the SVG masters (`build/logo.svg`, `build/mark.svg`) from `src/shared/glyph.json`.

## Publishing to the Microsoft Store

Everything that can be prepared is: see `store/SUBMISSION.md` for the step-by-step (what you must do in Partner Center, the three identity values to paste into `store/identity.json`, and `npm run dist:store`), `store/LISTING.md` for ready-to-paste listing copy and certification notes, and `store/PRIVACY.md` for the privacy policy to host.

## Scope

Gantry is deliberately small:

- Node projects only; no Python, Docker, or arbitrary server presets in the UI (a custom command can still run anything).
- Projects are added one at a time; there is no folder scan.
- Local machine only; no accounts, sync, telemetry, or in-app updater.
- Windows and macOS are the supported targets. Linux is not packaged or tested.
