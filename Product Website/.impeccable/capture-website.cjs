const { app, BrowserWindow } = require('electron');
const fs = require('node:fs/promises');
const path = require('node:path');

const outputDir = path.resolve(__dirname, 'review');
const url = 'http://127.0.0.1:5173';
const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

app.commandLine.appendSwitch('no-proxy-server');

async function capture(width, height, name) {
  const win = new BrowserWindow({
    width,
    height,
    show: false,
    useContentSize: true,
    webPreferences: { contextIsolation: true, sandbox: true, backgroundThrottling: false },
  });

  try {
    await delay(500);
    await win.loadURL(url);
    const debug = win.webContents.debugger;
    debug.attach('1.3');
    await debug.sendCommand('Emulation.setDeviceMetricsOverride', {
      width,
      height,
      deviceScaleFactor: 1,
      mobile: width < 520,
      screenWidth: width,
      screenHeight: height,
    });
    await win.webContents.executeJavaScript('document.fonts.ready');
    await win.webContents.executeJavaScript("document.documentElement.style.scrollBehavior = 'auto'");

    let contentHeight = await win.webContents.executeJavaScript('document.documentElement.scrollHeight');
    for (let y = 0; y < contentHeight; y += Math.floor(height * 0.75)) {
      await win.webContents.executeJavaScript(`window.scrollTo(0, ${y})`);
      await delay(90);
    }
    await win.webContents.executeJavaScript(`(async () => {
      window.scrollTo(0, 0);
      if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
      await Promise.all([...document.images].map((image) => image.complete ? Promise.resolve() : new Promise((resolve) => {
        image.addEventListener('load', resolve, { once: true });
        image.addEventListener('error', resolve, { once: true });
      })));
      document.querySelectorAll('[data-reveal]').forEach((node) => {
        node.classList.add('is-revealed');
        node.style.animation = 'none';
        node.style.opacity = '1';
        node.style.transform = 'none';
      });
      document.querySelectorAll('.hero h1, .hero__lead, .hero__actions, .release-note, .hero__requirements, .hero__mobile-panel, .hero__composition').forEach((node) => {
        node.style.animation = 'none';
        node.style.opacity = '1';
        node.style.transform = 'none';
      });
      document.querySelectorAll('.count-up__value').forEach((node) => { node.textContent = '500 ms'; });
      return true;
    })()`);
    await delay(650);
    contentHeight = await win.webContents.executeJavaScript('document.documentElement.scrollHeight');

    const full = await debug.sendCommand('Page.captureScreenshot', {
      format: 'png',
      captureBeyondViewport: true,
      clip: { x: 0, y: 0, width, height: contentHeight, scale: 1 },
    });
    await fs.writeFile(path.join(outputDir, `${name}.png`), Buffer.from(full.data, 'base64'));

    if (name === 'desktop' || name === 'mobile') {
      const retina = await debug.sendCommand('Page.captureScreenshot', {
        format: 'png',
        captureBeyondViewport: true,
        clip: { x: 0, y: 0, width, height, scale: 2 },
      });
      await fs.writeFile(path.join(outputDir, `${name}-2x.png`), Buffer.from(retina.data, 'base64'));
    }

    return { name, width, height: contentHeight };
  } finally {
    win.destroy();
  }
}

app.whenReady().then(async () => {
  await fs.mkdir(outputDir, { recursive: true });
  const results = [];
  const only = process.argv.find((arg) => arg.startsWith('--only='))?.split('=')[1];
  if (!only || only === 'desktop') results.push(await capture(1440, 900, 'desktop'));
  if (!only || only === 'mobile') results.push(await capture(390, 844, 'mobile'));
  if (!only || only === 'user-1000') results.push(await capture(1000, 700, 'user-1000'));
  console.log(JSON.stringify(results, null, 2));
  app.quit();
}).catch((error) => {
  console.error(error);
  app.exit(1);
});
