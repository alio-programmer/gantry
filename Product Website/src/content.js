// Page content. Every claim traces to knowledge base/02-features-and-claims.md and every image to
// knowledge base/04-screenshots.md. Hotspot rects are percentages of each image, measured from the
// real app's DOM when the screenshot was captured, so a click lands on the app's own button.

const image = (name) => `/images/${name}.webp`;

export const sections = [
  { id: 'top', label: 'Top' },
  { id: 'how-it-works', label: 'Press play' },
  { id: 'details', label: 'It finds the details' },
  { id: 'failures', label: 'Failures' },
  { id: 'out-of-the-way', label: 'Out of the way' },
  { id: 'privacy', label: 'Private by design' },
  { id: 'download', label: 'Download' },
  { id: 'faq', label: 'Questions' },
];

export const navItems = [
  ['How it works', '#how-it-works'],
  ['Local & private', '#privacy'],
  ['Requirements', '#download'],
  ['FAQ', '#faq'],
];

export const hero = {
  board: {
    src: image('panel/01-board-mixed-states'),
    width: 1116,
    height: 1704,
    alt: 'Gantry panel listing four projects: Storefront running on port 3000 with an Open link, Dashboard starting, Docs Site stopped and Orders API failed.',
    // The opaque panel inside the image, in image pixels. The rest is the transparent contact
    // shadow, which the LED power-on leaves dark. Measured from the image's alpha channel.
    panel: { left: 18, top: 18, right: 1098, bottom: 1686 },
  },
};

export const replay = {
  width: 1432,
  height: 316,
  rows: {
    stopped: {
      src: image('details/row-dashboard-stopped'),
      alt: 'Dashboard on port 5173, stopped. Its launch command is pnpm run dev.',
      button: { left: 70.39, top: 31.74, width: 8.94, height: 40.51 },
    },
    starting: {
      src: image('details/row-dashboard-starting'),
      alt: 'Dashboard starting for 1 second on port 5173.',
      button: { left: 70.39, top: 29.37, width: 8.94, height: 40.51 },
    },
    running: {
      src: image('details/row-dashboard-running'),
      alt: 'Dashboard running for 2 seconds. Port 5173 is now an Open link.',
      button: { left: 70.39, top: 29.37, width: 8.94, height: 40.51 },
      port: { left: 3.91, top: 13.92, width: 16.76, height: 53.16 },
    },
  },
  notice: {
    src: image('details/toast-project-live'),
    width: 1336,
    height: 206,
    alt: 'Notice: Dashboard is live at http://localhost:5173, with an Open button.',
  },
};

export const replaySteps = [
  {
    number: '01',
    title: 'Start',
    copy: 'Runs the saved command in the project folder, through the Windows shell.',
  },
  {
    number: '02',
    title: 'Check',
    copy: 'Asks the port every 500 ms. After two minutes with no answer, it says so and points you to the logs.',
  },
  {
    number: '03',
    title: 'Open',
    copy: 'When the port answers, the row turns Running and the port number becomes the link.',
  },
];

// From src/main/detect.ts, in the order Gantry checks them.
export const frameworks = [
  { port: '3000', name: 'Next.js', from: 'next' },
  { port: '3000', name: 'Nuxt', from: 'nuxt' },
  { port: '5173', name: 'SvelteKit', from: '@sveltejs/kit' },
  { port: '4321', name: 'Astro', from: 'astro' },
  { port: '5173', name: 'Remix', from: '@remix-run/dev' },
  { port: '5173', name: 'Vite', from: 'vite' },
  { port: '3000', name: 'Create React App', from: 'react-scripts' },
  { port: '4200', name: 'Angular', from: '@angular/core' },
  { port: '8000', name: 'Gatsby', from: 'gatsby' },
  { port: '3000', name: 'NestJS', from: '@nestjs/core' },
  { port: null, name: 'Express', from: 'express' },
  { port: null, name: 'Fastify', from: 'fastify' },
];

export const detectionFacts = [
  ['Package manager', 'From the lock file: npm, pnpm, yarn or bun. npm when there is none.'],
  ['Script', 'dev first, then start, serve, develop, dev:client or dev:server.'],
  ['Projects', 'Added one folder at a time. Each needs a readable package.json. There is no folder scanning.'],
];

export const addScreen = {
  src: image('panel/11-add-project-detected'),
  width: 1116,
  height: 1704,
  alt: 'Add project screen after choosing a folder: Gantry detected Vite, pnpm, the dev script and port 5174 from vite.config.ts.',
};

// The app's own wording, from src/main/process-manager.ts and src/main/toolchain.ts.
export const failureMessages = [
  { label: 'Port taken', message: 'Port 3000 is already in use.', note: 'Checked before anything starts.' },
  { label: 'Crash', message: 'Server exited with code 1.', note: 'With a View logs link on the row.' },
  { label: 'No answer', message: 'No response on port 4000 after 2 minutes. Check the logs.', note: 'The port check gives up after two minutes.' },
  { label: 'Node.js missing', message: 'npm was not found. Install Node.js, then restart Gantry.', note: 'Also warned about when you add the project.' },
];

export const failure = {
  row: {
    src: image('details/row-failed'),
    width: 1432,
    height: 389,
    alt: 'Orders API failed: “Server exited with code 1.” with a View logs link.',
    logs: { left: 24.02, top: 71.13, width: 14.17, height: 15.41 },
  },
  logs: {
    src: image('panel/14-logs-failed'),
    width: 1116,
    height: 1704,
    alt: 'Log view for Orders API showing a missing environment variable and “Server exited with code 1.”',
    output: { left: 1.88, top: 17.43, width: 96.24, height: 73.94 },
  },
};

export const fold = {
  board: {
    src: image('panel/02-board-all-live'),
    width: 1116,
    height: 1704,
    alt: 'Gantry panel with all four projects running, each port shown as an Open link.',
    collapse: { left: 88.44, top: 3.35, width: 7.53, height: 4.93 },
  },
  pill: {
    src: image('pill/pill-all-live'),
    width: 1116,
    height: 192,
    alt: 'Collapsed Gantry pill with four of four projects live.',
    expand: { left: 30.54, top: 10.94, width: 66.5, height: 78.13 },
  },
};

// The tray icon's lamp, in the order src/main/tray.ts checks the board.
export const trayLamps = [
  { tone: 'fault', state: 'Failed' },
  { tone: 'live', state: 'Running' },
  { tone: 'accent', state: 'Starting' },
  { tone: 'idle', state: 'Idle' },
];

export const storageScreen = {
  src: image('panel/17-settings-storage'),
  width: 1116,
  height: 1704,
  alt: 'Settings showing “Local storage ready”, the data file on this PC, and “Projects and preferences stay on this machine.” Version 0.1.0.',
};

// The published build, served by the Worker from the R2 bucket at /download/<file>. Every button,
// label and checksum on the page reads from here. A new release gets a new file name: never replace a
// file in the bucket under the same name.
export const release = {
  version: '0.1.0',
  date: '8 December 2026',
  file: 'Gantry-0.1.0-portable.exe',
  size: '107 MB', // no-break space: "107" and "MB" stay on one line
  sha256: 'a12a9a3ac78c2abf4ecf941627a7034bd9e1809f2c1939344498bf4d81571d4f',
};

export const downloadHref = `/download/${release.file}`;

export const requirements = [
  ['Platform', 'Windows 10 version 1809 or later, and Windows 11'],
  ['Architecture', 'No Arm64 package'],
  ['Needs', 'Node.js and npm, pnpm, yarn or bun on PATH'],
  ['Distribution', 'Portable .exe · no auto-update'],
  ['File', `${release.file} · ${release.size}`],
  ['Storage', '%APPDATA%\\Gantry\\gantry-data.json'],
  ['SHA-256', release.sha256],
  ['Licence', 'MIT · © 2026 Gaurav'],
];

export const faqs = [
  {
    question: 'What do I need?',
    answer: 'Windows 10 (version 1809 or later) or Windows 11, plus Node.js and your package manager. Gantry runs your project’s own scripts.',
  },
  {
    question: 'Which package managers work?',
    answer: 'npm, pnpm, yarn and bun.',
  },
  {
    question: 'Which frameworks does it recognise?',
    answer: 'Next.js, Nuxt, SvelteKit, Astro, Remix, Vite, Create React App, Angular, Gatsby, NestJS, Express and Fastify. For other Node projects, set the command and port yourself.',
  },
  {
    question: 'Where are my projects stored?',
    answer: 'In a small file on your PC, %APPDATA%\\Gantry\\gantry-data.json, with the logs in the same folder. There is no database to install in the portable or Store build. Deleting the program leaves that folder in place.',
  },
  {
    question: 'What happens when I close the window?',
    answer: 'It hides to the system tray and your servers keep running. Choose Quit from the tray menu to stop them and close Gantry.',
  },
  {
    question: 'Can it start everything at once?',
    answer: 'Yes. Start all and Stop all are in the panel and the tray menu.',
  },
  {
    question: 'Does it send my data anywhere?',
    answer: 'There is no account, analytics or tracking. With default settings, your project list, settings and logs stay on your PC. A custom GANTRY_MONGO_URI can point project storage at a remote MongoDB server.',
  },
  {
    question: 'Why might Windows warn me when I open it?',
    answer: 'The download is not code-signed yet, so Windows SmartScreen may warn you the first time. Choose More info, then Run anyway. Your browser may also ask whether to keep the file. You can check the file against the SHA-256 shown on this page: in PowerShell, run Get-FileHash on it.',
  },
  {
    question: 'Does it work on Mac or Linux?',
    answer: 'No. Gantry is for Windows.',
  },
];
