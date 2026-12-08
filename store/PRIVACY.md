# Gantry Privacy Policy

Effective date: `<fill in the date you publish>`

Gantry is a Windows desktop app published by `<your name or company, exactly as in Partner Center>`. It is a local tool. It has no accounts, no servers of its own and no tracking.

## What Gantry collects

Nothing. Gantry does not collect, transmit, sell or share any personal information. It has no analytics, no telemetry, no advertising and no crash reporting that sends anything off your computer.

## What Gantry stores on your computer

- **Your project list and preferences**: for each project you add, its name, folder path, package manager, script, launch command, port and URL, and when and how often you started it, plus settings such as the keyboard shortcut and notification choices. These are kept in a single file named `gantry-data.json` in the app's data folder. (If you choose to, by setting the `GANTRY_STORAGE` environment variable to `mongo`, they are kept in a MongoDB database instead, by default on your own computer at `127.0.0.1`.)
- **Recent log output** from the dev servers you start, in a `logs` folder in the same place, so the last run can be read again.

This data never leaves your PC, unless you deliberately point Gantry at a database on another computer. If you installed Gantry from the Microsoft Store, uninstalling it removes its data together with the app. The downloaded (portable) version has no uninstaller: to remove its data, delete the program, then delete the `%APPDATA%\Gantry` folder.

## Network use

Gantry connects only to `localhost` / `127.0.0.1` ports that you configure, to find out whether your own dev server is ready. When you ask it to, it opens the project's URL (normally a localhost address) in your default web browser. It makes no other network connections.

## Programs it runs and files it reads

Gantry runs the commands you configured for your own projects (for example `npm run dev`), with your normal Windows permissions, and stops them when you ask or when Gantry quits.

When you add or re-detect a project, Gantry reads that project's `package.json`, the names of its lock files, its Vite, Astro or Nuxt config files and its `.env` files. It does this only to suggest a name, command and port; in `.env` files it looks only for a `PORT=` line. Nothing from those files is kept except what you save (the project fields listed above), and none of it leaves your computer. Gantry itself never changes the files in your projects.

## Children

Gantry is a developer tool and is not directed at children.

## Changes

If this policy changes, the new version will be published at the same address with a new effective date.

## Contact

`<your contact email or support page, for example the repository's Issues URL>`
