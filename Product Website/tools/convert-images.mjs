import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';

// Every screenshot the page uses. Each one is marked Page or Optional in
// knowledge base/04-screenshots.md; the PNG masters stay in reference screenshot/.
const images = [
  'panel/01-board-mixed-states.png',
  'pill/pill-mixed-states.png',
  'details/row-dashboard-stopped.png',
  'details/row-dashboard-starting.png',
  'details/row-dashboard-running.png',
  'details/toast-project-live.png',
  'panel/11-add-project-detected.png',
  'details/row-failed.png',
  'panel/14-logs-failed.png',
  'panel/02-board-all-live.png',
  'pill/pill-all-live.png',
  'panel/17-settings-storage.png',
];

const sourceRoot = path.resolve('reference screenshot');
const outputRoot = path.resolve('public/images');

await Promise.all(images.map(async (relativePath) => {
  const outputPath = path.join(outputRoot, relativePath.replace(/\.png$/, '.webp'));
  await mkdir(path.dirname(outputPath), { recursive: true });
  await sharp(path.join(sourceRoot, relativePath))
    .webp({ lossless: true, effort: 6 })
    .toFile(outputPath);
  await writeFile(`${outputPath}.json`, `${JSON.stringify({
    origin: 'Supplied Gantry application screenshot; no generated or replaced imagery',
    source: `reference screenshot/${relativePath}`,
    transform: 'Lossless WebP conversion with sharp; PNG master retained',
  }, null, 2)}\n`);
  console.log(`${relativePath} → ${path.relative(process.cwd(), outputPath)}`);
}));
