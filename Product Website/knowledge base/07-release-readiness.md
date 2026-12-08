# 07 · Release readiness (distributing from your own website)

Checked on the development PC on 28 November 2026. Updated on 8 December 2026, when 0.1.0
went live. Update this file as items are fixed.

## Released: Gantry 0.1.0 (8 December 2026)

| | |
| --- | --- |
| File | `Gantry-0.1.0-portable.exe`, 112,708,381 bytes (107 MB) |
| SHA-256 | `a12a9a3ac78c2abf4ecf941627a7034bd9e1809f2c1939344498bf4d81571d4f` |
| Local copy | `dist/release/Gantry-0.1.0-portable.exe`, built from the working tree (no commits yet) |
| Download | `https://gantry.gauravbisht82754.workers.dev/download/Gantry-0.1.0-portable.exe` |
| Hosting | Cloudflare Worker `gantry` and the private R2 bucket `gantry-releases` (see `README.md`) |

- **Built into `dist/release`**, so the daily copy in `dist/win-unpacked` was not rebuilt and
  kept running.
- **Checked on the development PC only.** A copy with its own app ID, its own data folder and
  file storage opened to the empty board. Settings showed "Local storage ready" and v0.1.0.
  The real login entry and `%APPDATA%\Gantry` were unchanged afterwards.
- **Not checked: a PC without MongoDB or without Node.js.** The owner chose to release before
  that test, so the first people who download it are the first real test.
- **Download checked on the live site:** the file's SHA-256 matches the build. A resumed
  download gets the right part of the file (206), a request past the end gets 416, and an
  unknown file name gets 404.
- Seen in the check: the default shortcut, Ctrl+Alt+Space, is already taken by another app on
  the development PC.

### Publishing the next version

1. Set the version in `package.json`. `panel/17-settings-storage` shows the number, so
   regenerate that screenshot too.
2. Build into its own folder, from the repository root. `npm run dist` would rebuild
   `dist/win-unpacked`, the owner's daily copy, so do not use it:

   ```powershell
   npm run icons
   npm run notices
   npm run build
   npx electron-builder --win portable "-c.directories.output=dist/release"
   ```

   Keep the quotes: without them, PowerShell splits the last argument at the first dot.
3. Test it, ideally on another PC without MongoDB.
4. Upload it under its **new** file name, from `Product Website`. Without `--remote`, Wrangler
   writes only to the local test bucket:

   ```powershell
   npx wrangler r2 object put gantry-releases/Gantry-<version>-portable.exe --file "..\dist\release\Gantry-<version>-portable.exe" --remote
   ```

5. Run `Get-FileHash` on the file and note its size. Put the version, date, file name, size and
   SHA-256 in `release` in `src/content.js`, then run `npm run deploy`.

Never upload a different file under a name that is already in the bucket. Browsers and
Cloudflare may keep the old file for up to a year, and the SHA-256 on the page would no longer
match. Old versions stay downloadable until you delete them.

## Fixed: there was no current build to publish (8 December 2026)

`dist/Starter-0.1.0-portable.exe` (24 November) was built before the rename to Gantry and
before the storage code. **Do not publish it.** The released build is in `dist/release`.

**Trying a new portable `.exe` on the development PC has side effects:**

- While the daily copy is running, starting the new `.exe` only brings the daily copy
  forward, because both share one data folder and only one copy may run on it.
- With the daily copy quit, the new `.exe` starts with an empty list (it uses the local file).
  Both copies have the same app ID and the new one has "Launch at login" off, so the app will
  remove the daily copy's login entry. Opening the daily copy once afterwards should restore
  it, if the setting is on there.

## Fixed: the portable build needed MongoDB (28 November 2026)

- **Before:** only the Microsoft Store package saved to a local file. The portable `.exe`
  needed MongoDB, so on a PC without it no project could be added.
- **Now:** the portable download and the Store package both save to `gantry-data.json`.
  The app recognises the portable download by a variable that electron-builder's portable
  launcher sets (`src/main/index.ts`, `src/main/db.ts`). `npm run dev` and unpacked builds
  still use MongoDB. `GANTRY_STORAGE=mongo` or `file` overrides either way.
- **Checked:** unit tests in `tests/store.test.ts`, and an end-to-end run of a portable
  `.exe` built from this code. With a fresh data folder, "Add a project" was enabled. A demo
  project was added, started, answered a request on its port and stopped. It was still there
  after a restart. The app had no connection to MongoDB. The test copy had its own app ID, so
  it could not touch the real login entry. This ran on the development PC, which has MongoDB
  installed, **not** on a clean PC.
- **Not done:** an existing MongoDB project list is not copied into the file. To keep that
  list in a portable build, set `GANTRY_STORAGE=mongo` for your Windows user.
- **If you add an installer** (for example electron-builder's `nsis` target): an installed
  copy is not recognised as a download, so it would expect MongoDB. Extend the storage rule
  first.

## Still open after the release

### 2. The download is unsigned

The website says that SmartScreen may warn on first run and how to get past it. The choices
are code signing (a certificate or a signing service) or the Microsoft Store (`store/` is
prepared, and the Store signs the package). Read Microsoft's current SmartScreen guidance
before paying: signing may not remove the warning straight away.

Done: the SHA-256 is published next to the download, with the `Get-FileHash` command to check
it.

### 3. What "portable" means for users

- No installer, Start menu entry or uninstaller.
- No auto-update. Show the version number and a short change log on the site.
- Projects, settings and logs go in `%APPDATA%\Gantry`. Deleting the `.exe` leaves them
  behind.
- **(idea)** A conventional installer gives users a familiar install and uninstall. Read the
  installer note above first.

### 4. Pages and files the website needs

- **Download:** done on 8 December 2026. The page shows the version, file name, size,
  SHA-256, requirements and the unsigned-app note, all read from `release` in
  `src/content.js`.
- **Privacy policy:** start from `store/PRIVACY.md`. Its storage and uninstall wording was
  updated on 28 November 2026. Still to do:
  - fill the placeholders (effective date, publisher name, contact);
  - turn the website's own note into a full statement. The page already says the site
    self-hosts its fonts, adds no analytics or third-party scripts, and that Cloudflare
    handles each request, including the visitor's IP address.
- **Licence:** MIT (`LICENSE`), plus `build/THIRD-PARTY-NOTICES.txt` (`npm run notices`).
  `electron-builder.yml` adds both to the package. If the website serves the fonts itself,
  include their OFL notices there too.
- **Contact:** a support address or issue tracker. It will be public.

### 5. Name and domain

The only name check on record covers the Microsoft Store (`PRODUCT.md`). Check trademarks and
domain availability before buying a domain.

There is no domain yet: the site runs at the free `workers.dev` address. The owner keeps
`gauravbisht82754` in it on purpose, so friends can see whose site it is. That name is the
account's subdomain: changing it moves every Worker in the account and breaks links already
shared.

### 6. If you link to the source code

The repository has no commits yet. Publish it before linking to it. First look for personal
folder paths: `src/renderer/src/lib/mock.ts` and the images in `store/screenshots/` show
local project folders.

## Small app issues seen while photographing (not blockers)

File paths are under `src/renderer/src/`.

| Issue | Where |
| --- | --- |
| The "port already in use" notice cuts off its second line. | `components/Toasts.tsx` (`line-clamp-1`) |
| The remove dialog's dimming layer also covers the window's clear margin, so a square dark edge shows around the panel. | `components/ConfirmRemove.tsx` (full-window layer) |
| One state has two names: the row says "Failed", the log view says "Needs attention". | `components/ProjectRow.tsx`, `lib/format.ts` |
