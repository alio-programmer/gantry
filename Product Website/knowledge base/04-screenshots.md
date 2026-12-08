# 04 · Screenshot catalog

## How the images were made

- The app's **real interface**, built from the source on 28 November 2026 and photographed
  offscreen by Electron. Panels and pills are at 3×, close-ups at 4×, compositions are
  3840 px wide.
- **The data is staged.** Project names and `C:\dev\` folders are invented. No real paths or
  personal data. Log output is realistic sample text. State and error wording follows the
  app's code.
- They show the **portable (website) version**: Settings says "Launch at login", not the
  Store text. `panel/17` shows the storage section as the portable download shows it, with a
  made-up user folder.
- Animations are frozen. The starting ring is held at one frame.
- Checked: sampled pixels match the tokens (`#14150f` panel, `#0d0e09` composition
  background), the app fonts reported as loaded, every image was reviewed by eye, and a
  second run produced pixel-identical files.

## Using them

- `panel/` and `pill/` are **transparent PNGs**, like the real floating window. Each keeps
  the window's 6 px clear margin (18 px in the file) with a faint contact shadow.
  `panel/16` is the exception.
- True size is the file size ÷ 3: a panel is 372×568 CSS px. On 2× screens, panels and pills
  stay sharp up to 558 CSS px wide.
- `details/` are opaque crops at 4× (CSS size = file size ÷ 4).
- Place them on the dark brand surfaces. On a light background the panel still reads as a
  dark object, but check how its edge looks.
- Do not add drop shadows, 3D tilts, or laptop or browser frames. They break the hairline
  style, and a browser frame would suggest Gantry is a website.
- Serve WebP or AVIF, keep these PNGs as masters, and set `width` and `height`.

**Use** column: **Page** = made for the landing page. **Optional** = fine in the right
section. **Reference** = for designers and agents only. Do not publish.

## panel/ (1116×1704)

| File | Use | Shows / suggested alt text |
| --- | --- | --- |
| [01-board-mixed-states](../reference%20screenshot/panel/01-board-mixed-states.png) | Page (hero) | Gantry panel listing four projects: Storefront running on port 3000 with an Open link, Dashboard starting, Docs Site stopped and Orders API failed. |
| [02-board-all-live](../reference%20screenshot/panel/02-board-all-live.png) | Page | Gantry panel with all four projects running, each port shown as an Open link. |
| [03-board-one-starting](../reference%20screenshot/panel/03-board-one-starting.png) | Page | Gantry panel with Dashboard starting on port 5173 and three projects stopped. |
| [04-board-all-idle](../reference%20screenshot/panel/04-board-all-idle.png) | Optional | Gantry panel with four stopped projects, each showing its launch command. |
| [05-board-ready-toast](../reference%20screenshot/panel/05-board-ready-toast.png) | Page | Gantry showing the notice "Dashboard is live" with an Open button. |
| [06-board-port-in-use-toast](../reference%20screenshot/panel/06-board-port-in-use-toast.png) | **Reference** | Port clash notice. The app itself cuts off its second line. |
| [07-board-row-menu](../reference%20screenshot/panel/07-board-row-menu.png) | Optional | A project menu: Open localhost, View logs, Edit project, Reveal folder, Remove project. |
| [08-board-node-missing](../reference%20screenshot/panel/08-board-node-missing.png) | Optional (requirements, FAQ) | A project row saying npm was not found and Node.js needs to be installed. |
| [09-empty-first-run](../reference%20screenshot/panel/09-empty-first-run.png) | Optional (getting started) | Empty Gantry panel reading "Nothing on the board" with an Add a project button. |
| [10-add-project-blank](../reference%20screenshot/panel/10-add-project-blank.png) | **Reference** | Blank Add form. It scrolls, so the last line is cut off. |
| [11-add-project-detected](../reference%20screenshot/panel/11-add-project-detected.png) | Page | Add project screen after choosing a folder: Gantry detected Vite, pnpm, the dev script and port 5174 from vite.config.ts. |
| [12-edit-project](../reference%20screenshot/panel/12-edit-project.png) | Optional | Edit project screen for Storefront with detected Next.js settings, all editable. |
| [13-logs-running](../reference%20screenshot/panel/13-logs-running.png) | Page | Log view for Storefront with the start command, the ready line and recent requests. |
| [14-logs-failed](../reference%20screenshot/panel/14-logs-failed.png) | Page (failures) | Log view for Orders API showing a missing environment variable and "Server exited with code 1." |
| [15-settings](../reference%20screenshot/panel/15-settings.png) | Optional | Settings: start collapsed, the Ctrl+Alt+Space shortcut, launch at login, open the browser when ready, notifications. |
| [16-confirm-remove](../reference%20screenshot/panel/16-confirm-remove.png) | **Reference** | Remove dialog. The app's dimming layer also covers the clear margin, leaving a square dark edge. |
| [17-settings-storage](../reference%20screenshot/panel/17-settings-storage.png) | Optional (local and private) | Settings showing "Local storage ready", the data file on this PC, and "Projects and preferences stay on this machine." Also shows version 0.1.0. |

In `14`, the header says "Needs attention" while the board row says "Failed". That is the
app's own wording.

## pill/ (1116×192)

| File | Use | Suggested alt text |
| --- | --- | --- |
| [pill-mixed-states](../reference%20screenshot/pill/pill-mixed-states.png) | Page | Collapsed Gantry pill: one project failed, one of four live. |
| [pill-all-live](../reference%20screenshot/pill/pill-all-live.png) | Page | Collapsed Gantry pill with four of four projects live. |
| [pill-one-starting](../reference%20screenshot/pill/pill-one-starting.png) | Optional | Collapsed Gantry pill with one of four projects starting. |
| [pill-all-idle](../reference%20screenshot/pill/pill-all-idle.png) | Optional | Collapsed Gantry pill with no projects running. |

## details/ (4× close-ups)

| File | Size | Use | Suggested alt text |
| --- | --- | --- | --- |
| [header-live-count](../reference%20screenshot/details/header-live-count.png) | 1432×208 | Optional | Gantry header: service line, one failed, one of four live. |
| [row-running](../reference%20screenshot/details/row-running.png) | 1432×318 | Page | Storefront running for 12 minutes, port 3000 with an Open link. |
| [row-starting](../reference%20screenshot/details/row-starting.png) | 1432×318 | Page | Dashboard starting for 7 seconds on port 5173. |
| [row-stopped](../reference%20screenshot/details/row-stopped.png) | 1432×333 | Optional | Docs Site stopped, showing the command npm run dev. |
| [row-failed](../reference%20screenshot/details/row-failed.png) | 1432×389 | Page | Orders API failed: "Server exited with code 1." with a View logs link. |
| [row-node-missing](../reference%20screenshot/details/row-node-missing.png) | 1432×454 | Optional | npm was not found. Install Node.js, then restart Gantry. |
| [toast-project-live](../reference%20screenshot/details/toast-project-live.png) | 1336×206 | Page | Notice: Dashboard is live at http://localhost:5173, with an Open button. |
| [add-detection-summary](../reference%20screenshot/details/add-detection-summary.png) | 1296×220 | Page | Detected: Vite, pnpm, dev script, port 5174 from vite.config.ts. |
| [row-dashboard-stopped](../reference%20screenshot/details/row-dashboard-stopped.png) | 1432×316 | Page | Dashboard on port 5173, stopped. Its launch command is pnpm run dev. |
| [row-dashboard-starting](../reference%20screenshot/details/row-dashboard-starting.png) | 1432×316 | Page | Dashboard starting for 1 second on port 5173. |
| [row-dashboard-running](../reference%20screenshot/details/row-dashboard-running.png) | 1432×316 | Page | Dashboard running for 2 seconds. Port 5173 is now an Open link. |

The three `row-dashboard-*` shots are one project in the order the app moves through, cut to
one shared height (79 CSS px, without the row's bottom rule) so a page can swap or flip between
them without the frame changing size. With `toast-project-live` they make the website's
"Press play" replay. Added 29 November 2026 (scenarios `dashboard-starting` and
`dashboard-live` in `tools/demo-data.cjs`).

## compositions/ (opaque, dark brand surface, no text)

| File | Size | Use | Notes |
| --- | --- | --- | --- |
| [hero-panel-with-copy-space](../reference%20screenshot/compositions/hero-panel-with-copy-space.png) | 3840×2400 | Page | Panel on the right. About the left 60% is empty for a headline. Alt text as `panel/01`. |
| [trio-board-logs-add](../reference%20screenshot/compositions/trio-board-logs-add.png) | 3840×2160 | Optional | Three screens: the board, live logs, and adding a project with detected settings. |
| [expanded-and-collapsed](../reference%20screenshot/compositions/expanded-and-collapsed.png) | 3840×2160 | Optional | Gantry as a pill, as the open board, and showing logs. |

Three-screen layouts become unreadable on phones. Use single panels there.

## Not captured: do not fake these

- The tray icon in the real Windows taskbar, or a real Windows notification.
- The panel floating over a real editor and browser (the "stays on top" moment).
- Video or GIF of a row turning live.

These need a real recording on a clean desktop, with anything private closed first. A clearly
drawn illustration is also honest. Motion specs are in 03.

## Regenerating

From the project root, after `npm install`:

```powershell
node "Product Website/knowledge base/tools/run.mjs"
```

For one shot, add `--only=13-logs-running`. If a composition uses that shot, run the
composition by name as well. The tool builds into a temporary folder, so `out/` and `dist/`
are untouched, and nothing appears on screen.

| File in `tools/` | Job |
| --- | --- |
| `run.mjs` | Builds the app, then runs the capture |
| `capture.cjs` | The shot list, sizes and compositions |
| `preload.cjs` | Stands in for the app's preload and serves demo data |
| `demo-data.cjs` | Demo projects, states, logs and detection results |

If the app's interface changes, update the `ready` and click targets in `capture.cjs`
(button labels and visible text). The tool stops with an error if a screen does not appear.
