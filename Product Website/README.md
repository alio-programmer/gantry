# Gantry distribution website

Single-page React + Vite website for Gantry. Product claims, release status, image usage and visual rules come from `knowledge base/` and `DESIGN_SYSTEM.md`; the website-specific charter is in `DESIGN.md`.

## Run

```powershell
npm install
npm run dev
```

Vite serves the site at `http://127.0.0.1:5173`.

## Build

```powershell
npm run images  # regenerate lossless WebP derivatives after screenshots change
npm run build
npm run preview
```

The production output is `dist/`. PNG masters remain in `reference screenshot/`; each generated WebP has a provenance sidecar in `public/images/`.

## Deploy

The site runs as the Cloudflare Worker `gantry` at `https://gantry.gauravbisht82754.workers.dev`, configured in `wrangler.jsonc`. `worker/index.js` serves `dist/` as static assets and streams `/download/<file>` from the private R2 bucket `gantry-releases`.

```powershell
npm run worker:dev  # build, then run the Worker locally with a local test bucket
npm run deploy      # build, then publish to Cloudflare
```

The root `.claude/launch.json` has a `website-worker` entry that runs `worker:dev`'s Worker on port 8788. Locally, the Worker reads a separate bucket in `.wrangler/state` that holds only a test file, so the page's Download buttons return 404 there. That is expected. To try one, put a file in it with `npx wrangler r2 object put gantry-releases/<file> --file <path> --local`. Wrangler must be logged in to the Cloudflare account (`npx wrangler login`). Pages are static assets, which are free and unlimited. Each download runs the Worker once, and the free plan allows 100,000 Worker requests a day.

The release steps are in `knowledge base/07-release-readiness.md`. Upload each version under a new file name, then update `release` in `src/content.js`: every Download button, label and checksum on the page reads from it.

## Motion and interaction

The page behaves like the departure board it describes. The charter is `DESIGN.md` §6.

| File | What it holds |
| --- | --- |
| `src/flap.js` | The split-flap engine. It lays flap cells over real text, measured from the text itself, flips them, then hands back to the text. |
| `src/flap-components.jsx` | `FlapText` (headline, ports, remarks), `FlapImage` (screenshots that change like a flap module), `Words` (headings rising out of a mask), `Hotspot` (a button laid over a button inside a screenshot) |
| `src/demos.jsx` | Press play (the replay), the departures board, the failure log stream and the fold |
| `src/motion.jsx` | Reveal observer, glass header, header service line, hero pointer light, preloading |
| `src/content.js` | Copy, data and hotspot positions |

- **Motion is opt-in.** An inline script in `index.html` adds `motion` to `<html>` unless the visitor prefers reduced motion. Every hidden-before-reveal style is scoped to `.motion`, so without it the page renders in its final state. The demos still change state on click.
- **Hotspots** are percentages of each image, measured from the real app's DOM when the screenshot was captured (`knowledge base/tools`). If a screenshot is regenerated with a different layout, measure them again.
- **Reveals:** `data-reveal="up"` fades an element up, `data-reveal="words"` is used by `Words`, and `data-reveal="rule"` draws a section's top rule. `--delay` staggers them.
- **Timing tokens** sit at the top of `src/styles.css`: `--ease-out`, `--ease-in-out`, `--t-fast`, `--t-base` and `--t-slow`.
- **Preview:** the root `.claude/launch.json` has a `website` entry that serves this folder on port 5180.

## Content and release rules

- All public screenshots map directly to files in `reference screenshot/` and are marked Page or Optional in `knowledge base/04-screenshots.md`.
- Fonts self-host through Fontsource; no analytics, remote font service or third-party scripts are included.
- Cloudflare serves the pages, the self-hosted fonts and the downloads, so it handles each request, including the visitor's IP address. The privacy section of the page says so.
- Download buttons link to `/download/<release.file>`. Gantry 0.1.0 has been live since 8 December 2026. It was released before a test on a PC without MongoDB or Node.js; see `knowledge base/07-release-readiness.md`.
- The current portable and Store builds save projects and settings in `%APPDATA%\Gantry\gantry-data.json`. Development and unpacked builds retain MongoDB defaults.
