# Gantry website: knowledge base

Start here if you are designing or building the website that distributes **Gantry**
(landing page, download page, privacy page).

Written 28 November 2026 against the current source, version 0.1.0. The repository has no
commits yet, so there is no commit to pin this to.

## Read before doing anything

1. **There is no release build yet.** The portable download no longer needs MongoDB (fixed
   28 November 2026), but a fresh build still has to be made and tried on another PC before a
   Download button goes live. See [07 Release readiness](07-release-readiness.md). Design
   work can start now.
2. **Follow the owner's UI protocol.** Invoke the `ui-design-protocol` skill and write the
   website's own Design Charter into its `DESIGN.md` before any UI code. Files 03 and 05 are
   raw material for that charter. They are not the charter.
3. **Claim only what [02](02-features-and-claims.md) supports**, and nothing in its
   "Do not say" table.
4. **Publish only images marked Page or Optional** in [04](04-screenshots.md).

## Reading order

| File | What it answers |
| --- | --- |
| [01 Product](01-product.md) | What Gantry is, who it is for, what is out of scope |
| [02 Features and claims](02-features-and-claims.md) | What the app really does, with source files, and what not to claim |
| [03 Brand](03-brand.md) | Colours, contrast, type, surface rules, mark, motion, asset files |
| [04 Screenshots](04-screenshots.md) | Every image: what it shows, whether to publish it, alt text |
| [05 Landing page brief](05-landing-page-brief.md) | Page goal, structure, design direction, quality checks |
| [06 Copy bank](06-copy-bank.md) | Voice, draft headlines and sections, FAQ, the app's own wording |
| [07 Release readiness](07-release-readiness.md) | Blockers and facts for distributing from your own website |

## Folder map

```
Product Website/
├── reference screenshot/    images only (catalogued in 04)
│   ├── panel/               17 full panel screens, 1116×1704
│   ├── pill/                4 collapsed pill states, 1116×192
│   ├── details/             11 close-ups for feature callouts
│   └── compositions/        3 ready-made layouts on the dark brand surface
└── knowledge base/
    ├── 01 to 07 (.md)
    ├── assets/              logo and mark files, favicon, gantry-tokens.css
    └── tools/               regenerates every screenshot
```

## Source of truth

If this folder and the code disagree, **the code wins**. Paths are from the project root,
two levels above this folder.

| Topic | File |
| --- | --- |
| Colour tokens, type classes, motion | `src/renderer/src/styles.css` |
| The app's design charter | `DESIGN.md` |
| Product intent, users, scope | `PRODUCT.md` |
| Feature overview | `README.md` |
| Where data is stored | `src/main/db.ts` |
| Project detection | `src/main/detect.ts` |
| Start, readiness, stop, logs, error wording | `src/main/process-manager.ts`, `src/main/toolchain.ts` |
| Window, tray, notifications | `src/main/window.ts`, `src/main/tray.ts`, `src/main/index.ts` |
| Logo geometry | `src/shared/glyph.json` |
| Listing copy and privacy text | `store/LISTING.md`, `store/PRIVACY.md` |

## Old material that looks current: do not use it

| Path | Why |
| --- | --- |
| `.impeccable/` | The first design, under the old name "Starter": grid logo, boxed `:3000` chips, system fonts, soft corners. `DESIGN.md` replaced it. |
| `store/screenshots/` | Microsoft Store variants. Settings describes a Store app, and the images show the author's real folder paths. |
| `dist/Starter-0.1.0-portable.exe` | Built before the rename to Gantry. Never publish it. |
| `dist/win-unpacked/` | The copy the owner runs every day, from an older build. Never publish it, and do not stop it or rebuild over it without asking. |
| Demo data in `src/renderer/src/lib/mock.ts` | Uses the author's folder paths and reports version 1.0.0. Fine for development, not for public images. |

## Regenerate the screenshots

From the project root:

```powershell
node "Product Website/knowledge base/tools/run.mjs"
```

Details are in [04](04-screenshots.md#regenerating).
