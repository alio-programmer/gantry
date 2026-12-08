# 06 · Copy bank

Drafts for the owner to edit. Factual lines trace to [02](02-features-and-claims.md). Section
copy is adapted from `store/LISTING.md`.

## Voice

Plain, concrete and short. Headings read like signage (nouns, numbers, verbs). Body text uses
full sentences. State facts. When something fails, say what happened and what to do. No hype
words and no exclamation marks.

## Headlines (pick one)

- One click from idle to running.
- Your dev servers, on one board.
- A departure board for localhost.
- Press play. Watch it go live.

## Subheads

- A small always-on-top panel for Windows that starts, stops and opens your local Node dev
  servers.
- Gantry reads package.json, runs the right command, tells you when the port answers and
  turns the port number into a link.

## Buttons and microcopy

- Primary: **Download for Windows**
- Under the button: Windows 10 or 11 · Needs Node.js · Free *(confirm "Free")*
- By the file: Gantry 0.1.0 · portable .exe *(confirm version and format at release)*
- Secondary: **See how it works**

## Section copy

**One click from idle to running**
Press play on a project. Gantry runs the right command, watches the port and turns the row
live when the server answers. The port number becomes the link to your running project.

**A departure board for your projects**
Every project is a row with its port, name, state and uptime. A segmented line along the top
shows the whole board at a glance, even when the panel is collapsed to a thin pill.

**It finds the details. You stay in control.**
Pick a folder. Gantry reads package.json to suggest the package manager, script, port and
URL. Change anything it gets wrong, or use your own command.

**Stops cleanly**
Stopping a project ends its whole process tree, including child processes. Quit Gantry and it
stops the servers it started.

**Failures explain themselves**
A busy port, a crashed server or a server that never answers says what happened. The live log
is one click away.

**Stays out of the way**
Keep the panel open or shrink it to a pill. Ctrl+Alt+Space shows and hides it, the tray lamp
shows the state of the board, and optional notifications tell you when a server is ready or
has stopped.

**Private by design**
No account, no analytics, no tracking. Your project list, settings and logs stay on your PC.
*(Check the privacy table in 02 before publishing.)*

## FAQ drafts

**What do I need?**
Windows 10 (version 1809 or later) or Windows 11, plus Node.js and your package manager.
Gantry runs your project's own scripts.

**Which package managers work?**
npm, pnpm, yarn and bun.

**Which frameworks does it recognise?**
Next.js, Nuxt, SvelteKit, Astro, Remix, Vite, Create React App, Angular, Gatsby, NestJS,
Express and Fastify. For other Node projects, set the command and port yourself.

**What happens when I close the window?**
It hides to the system tray and your servers keep running. Choose Quit from the tray menu to
stop them and close Gantry.

**Can it start everything at once?**
Yes. Start all and Stop all are in the panel and the tray menu.

**Does it send my data anywhere?**
There is no account, analytics or tracking. Your project list and logs stay on your PC.

**Why does Windows warn me when I open it?** *(only while the download is unsigned)*
The download is not code-signed yet, so Windows SmartScreen may warn you the first time. You
can check the file against the SHA-256 shown on this page.

**Where are my projects stored?**
In a small file on your PC, `%APPDATA%\Gantry\gantry-data.json`, with the logs in the same
folder. There is no database to install. Deleting the program leaves that folder in place.

**Is it free?**
*(Owner to confirm.)* Gantry is MIT licensed.

**Does it work on Mac or Linux?**
No. Gantry is for Windows.

## The app's own wording

Use these exactly when a caption points at a screen.

| Moment | Wording |
| --- | --- |
| Empty board | "Nothing on the board" · "Add a Node project and Gantry reads its command, port and URL from package.json." · "Add a project" |
| Ready | "{project} is live" |
| Port clash | "Port {port} is already in use." · "Something else is already listening on that port." |
| Crash | "Server exited with code {code}." |
| No answer | "No response on port {port} after 2 minutes. Check the logs." |
| Missing Node.js | "npm was not found. Install Node.js, then restart Gantry." |
| Settings footnote | "Servers stop when Gantry quits. Nothing is left running in the background." |
| Storage status | "Local storage ready" |
| Storage footnote | "Projects and preferences stay on this machine." |
| Remove dialog | "This takes the project off the board and stops it if it is running. The project folder and its files are untouched." |
